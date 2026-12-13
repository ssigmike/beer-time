// Beer Time – Monte Carlo simulator
//
// Implements the exact game rules from docs/GDD.md. Config comes from math/config.json
// via math/tools/flatten.mjs (single source of truth).
//
// Build:  gcc -O3 -march=native -pthread -o beer_sim beer_sim.c -lm
// Run:    ./beer_sim <cfg.flat> <mode> <n> [seed] [threads]
//   mode: base    natural game, 1x bet
//         hunt    natural game, Double Draft (2x bet)
//         buy_fs  n bought Beer Time bonuses (cost 100x)
//         buy_hh  n bought Happy Hour bonuses (cost 400x)
//         fs4     n bonuses with the 4-scatter trigger parameters
//         basenf  base game without playing the free spins (triggers are only counted)
//         huntnf  Double Draft without playing the free spins
// Output: one JSON object on stdout. All amounts are multiples of the base bet.

#include <math.h>
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define NCOLS 6
#define NROWS 5
#define NCELLS (NCOLS * NROWS)
enum { S_H1, S_H2, S_H3, S_H4, S_L1, S_L2, S_L3, S_L4, NPAY = 8, S_SC = 8, S_MM = 9, S_GC = 10, NSYM = 11 };
enum { M_BASE, M_HUNT, M_FS, M_HH, NMODE };
#define MAXLVL 32
#define NHIST 15

// ---------------------------------------------------------------- RNG (xoshiro256**)
typedef struct { uint64_t s[4]; } rng_t;
static inline uint64_t rotl(uint64_t x, int k) { return (x << k) | (x >> (64 - k)); }
static inline uint64_t rng_next(rng_t *r) {
  uint64_t *s = r->s, res = rotl(s[1] * 5, 7) * 9, t = s[1] << 17;
  s[2] ^= s[0]; s[3] ^= s[1]; s[1] ^= s[2]; s[0] ^= s[3]; s[2] ^= t; s[3] = rotl(s[3], 45);
  return res;
}
// Unbiased integer in [0, n) (Lemire)
static inline uint32_t rand_below(rng_t *r, uint32_t n) {
  uint64_t m = (uint64_t)(uint32_t)(rng_next(r) >> 32) * n;
  uint32_t l = (uint32_t)m;
  if (l < n) {
    uint32_t t = -n % n;
    while (l < t) { m = (uint64_t)(uint32_t)(rng_next(r) >> 32) * n; l = (uint32_t)m; }
  }
  return (uint32_t)(m >> 32);
}
static uint64_t splitmix(uint64_t *x) {
  uint64_t z = (*x += 0x9E3779B97F4A7C15ull);
  z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull; z = (z ^ (z >> 27)) * 0x94D049BB133111EBull;
  return z ^ (z >> 31);
}

// ---------------------------------------------------------------- config
typedef struct { uint32_t cum[NSYM], tot; } wtab_t;
typedef struct {
  wtab_t all, noscat, lastcall; // lastcall: no scatter, no golden cap
  uint32_t mcum[4], mtot;        // mini mug value weights
} mode_t_;

static mode_t_ MODE[NMODE];
static int MUGVAL[4];
static double PAY[NPAY][NCELLS + 1];
static double METER[MAXLVL];
static int LMAX;
static uint32_t TROM_NUM, TROM_DEN;
static int TROM_N[16], TROM_NW_CUM[16], TROM_K, TROM_NW_TOT;
static double SCATPAY[NCOLS + 1];
static int FS_SPINS[3], FS_START[3], FS_MODE[3];
static int RETRIG[NCOLS + 1];
static double BUY_COST[2]; static int BUY_SPINS[2], BUY_START[2], BUY_MODE[2];
static double HUNT_COST, MAXWIN;

static int read_nums(const char *s, double *out, int max) {
  int n = 0; char *end;
  while (n < max) { double v = strtod(s, &end); if (end == s) break; out[n++] = v; s = end; }
  return n;
}
static void build_wtab(wtab_t *t, const double *w, int skip_sc, int skip_gc) {
  uint32_t acc = 0;
  for (int i = 0; i < NSYM; i++) {
    uint32_t wi = (uint32_t)llround(w[i]);
    if ((skip_sc && i == S_SC) || (skip_gc && i == S_GC)) wi = 0;
    acc += wi; t->cum[i] = acc;
  }
  t->tot = acc;
}
static void load_cfg(const char *path) {
  FILE *f = fopen(path, "r");
  if (!f) { perror(path); exit(1); }
  char line[4096], key[64]; double v[64]; double tiers[8] = {0}; int ntiers = 0;
  double pay[NPAY][8]; int have = 0;
  double w[NMODE][NSYM], mw[NMODE][4];
  while (fgets(line, sizeof line, f)) {
    int off = 0;
    if (sscanf(line, "%63s%n", key, &off) != 1) continue;
    int n = read_nums(line + off, v, 64);
    if (!strcmp(key, "pay_tiers")) { ntiers = n; memcpy(tiers, v, n * sizeof(double)); }
    else if (!strncmp(key, "pay_", 4)) { int s = atoi(key + 4); for (int i = 0; i < n; i++) pay[s][i] = v[i]; }
    else if (!strcmp(key, "meter")) { LMAX = n - 1; memcpy(METER, v, n * sizeof(double)); }
    else if (!strncmp(key, "w_", 2) || !strncmp(key, "mugw_", 5)) {
      const char *m = strchr(key, '_') + 1; int mi = -1;
      if (!strcmp(m, "base")) mi = M_BASE; else if (!strcmp(m, "hunt")) mi = M_HUNT;
      else if (!strcmp(m, "fs")) mi = M_FS; else if (!strcmp(m, "hh")) mi = M_HH;
      if (mi < 0) continue;
      if (key[0] == 'w') memcpy(w[mi], v, NSYM * sizeof(double)); else memcpy(mw[mi], v, 4 * sizeof(double));
    }
    else if (!strcmp(key, "mugval")) for (int i = 0; i < 4; i++) MUGVAL[i] = (int)v[i];
    else if (!strcmp(key, "trom_chance")) { TROM_NUM = (uint32_t)v[0]; TROM_DEN = (uint32_t)v[1]; }
    else if (!strcmp(key, "trom_n")) { TROM_K = n; for (int i = 0; i < n; i++) TROM_N[i] = (int)v[i]; }
    else if (!strcmp(key, "trom_nw")) { int a = 0; for (int i = 0; i < n; i++) { a += (int)v[i]; TROM_NW_CUM[i] = a; } TROM_NW_TOT = a; }
    else if (!strcmp(key, "scatpay")) for (int i = 0; i <= NCOLS; i++) SCATPAY[i] = v[i];
    else if (!strcmp(key, "fs_spins")) for (int i = 0; i < 3; i++) FS_SPINS[i] = (int)v[i];
    else if (!strcmp(key, "fs_start")) for (int i = 0; i < 3; i++) FS_START[i] = (int)v[i];
    else if (!strcmp(key, "fs_mode")) for (int i = 0; i < 3; i++) FS_MODE[i] = (int)v[i];
    else if (!strcmp(key, "retrig")) for (int i = 0; i <= NCOLS; i++) RETRIG[i] = (int)v[i];
    else if (!strcmp(key, "buy_fs") || !strcmp(key, "buy_hh")) {
      int b = key[5] == 'h'; BUY_COST[b] = v[0]; BUY_SPINS[b] = (int)v[1]; BUY_START[b] = (int)v[2]; BUY_MODE[b] = (int)v[3];
    }
    else if (!strcmp(key, "hunt_cost")) HUNT_COST = v[0];
    else if (!strcmp(key, "maxwin")) MAXWIN = v[0];
    have++;
  }
  fclose(f);
  // paytable by exact count
  for (int s = 0; s < NPAY; s++)
    for (int k = 0; k <= NCELLS; k++) {
      double p = 0;
      for (int t = 0; t < ntiers; t++) if (k >= tiers[t]) p = pay[s][t];
      PAY[s][k] = p;
    }
  for (int m = 0; m < NMODE; m++) {
    build_wtab(&MODE[m].all, w[m], 0, 0);
    build_wtab(&MODE[m].noscat, w[m], 1, 0);
    build_wtab(&MODE[m].lastcall, w[m], 1, 1);
    uint32_t a = 0;
    for (int i = 0; i < 4; i++) { a += (uint32_t)llround(mw[m][i]); MODE[m].mcum[i] = a; }
    MODE[m].mtot = a;
  }
}

// ---------------------------------------------------------------- grid
typedef struct {
  uint8_t col[NCOLS][NROWS];
  uint8_t n[NCOLS];
  uint8_t hasSc[NCOLS];
  int cnt[NSYM];
} grid_t;

static inline int draw(rng_t *r, const wtab_t *t) {
  uint32_t x = rand_below(r, t->tot);
  int i = 0;
  while (x >= t->cum[i]) i++;
  return i;
}
static inline int draw_mug(rng_t *r, const mode_t_ *m) {
  uint32_t x = rand_below(r, m->mtot);
  int i = 0;
  while (x >= m->mcum[i]) i++;
  return MUGVAL[i];
}
// A symbol "lands": mini mugs pour (+foam levels), golden caps are collected.
static inline void land(rng_t *r, const mode_t_ *m, int s, int *level, int *caps) {
  if (s == S_MM) { *level += draw_mug(r, m); if (*level > LMAX) *level = LMAX; }
  else if (s == S_GC) (*caps)++;
}
// Fill a column up to NROWS. At most one scatter per column.
static inline void fill_col(rng_t *r, grid_t *g, int c, const mode_t_ *m, int lastcall, int *level, int *caps) {
  while (g->n[c] < NROWS) {
    int s = lastcall ? draw(r, &m->lastcall) : g->hasSc[c] ? draw(r, &m->noscat) : draw(r, &m->all);
    g->col[c][g->n[c]++] = (uint8_t)s;
    g->cnt[s]++;
    if (s == S_SC) g->hasSc[c] = 1;
    land(r, m, s, level, caps);
  }
}
// Fresh grid without landing effects (used before Round On Me / Last Call checks).
static inline void gen_raw(rng_t *r, grid_t *g, const mode_t_ *m, int lastcall) {
  memset(g, 0, sizeof *g);
  for (int c = 0; c < NCOLS; c++)
    for (int i = 0; i < NROWS; i++) {
      int s = lastcall ? draw(r, &m->lastcall) : g->hasSc[c] ? draw(r, &m->noscat) : draw(r, &m->all);
      g->col[c][i] = (uint8_t)s; g->cnt[s]++;
      if (s == S_SC) g->hasSc[c] = 1;
    }
  for (int c = 0; c < NCOLS; c++) g->n[c] = NROWS;
}
static inline void land_all(rng_t *r, grid_t *g, const mode_t_ *m, int *level, int *caps) {
  for (int c = 0; c < NCOLS; c++)
    for (int i = 0; i < NROWS; i++) land(r, m, g->col[c][i], level, caps);
}
static inline double eval_pays(const grid_t *g, uint32_t *mask) {
  double p = 0; uint32_t mk = 0;
  for (int s = 0; s < NPAY; s++) if (g->cnt[s] >= 8) { p += PAY[s][g->cnt[s]]; mk |= 1u << s; }
  *mask = mk;
  return p;
}
static inline int has_win(const grid_t *g) {
  for (int s = 0; s < NPAY; s++) if (g->cnt[s] >= 8) return 1;
  return 0;
}
// Winning symbols pop together with the (already poured) mini mugs and collected golden caps.
static inline void remove_winners(grid_t *g, uint32_t mask) {
  mask |= (1u << S_MM) | (1u << S_GC);
  for (int c = 0; c < NCOLS; c++) {
    int k = 0;
    for (int i = 0; i < g->n[c]; i++) {
      int s = g->col[c][i];
      if ((mask >> s) & 1u) g->cnt[s]--; else g->col[c][k++] = (uint8_t)s;
    }
    g->n[c] = (uint8_t)k;
  }
}
static inline int count_sc(const grid_t *g) {
  int n = 0;
  for (int c = 0; c < NCOLS; c++) n += g->hasSc[c];
  return n;
}
// "This Round's On Me": the waitress serves k Steins onto random non-scatter cells.
static void apply_trom(rng_t *r, grid_t *g) {
  uint32_t x = rand_below(r, (uint32_t)TROM_NW_TOT);
  int j = 0;
  while ((int)x >= TROM_NW_CUM[j]) j++;
  int k = TROM_N[j];
  int pos[NCELLS], np = 0;
  for (int c = 0; c < NCOLS; c++)
    for (int i = 0; i < NROWS; i++) if (g->col[c][i] != S_SC) pos[np++] = c * NROWS + i;
  if (k > np) k = np;
  for (int i = 0; i < k; i++) {
    int jj = i + (int)rand_below(r, (uint32_t)(np - i));
    int t = pos[i]; pos[i] = pos[jj]; pos[jj] = t;
    int c = pos[i] / NROWS, rr = pos[i] % NROWS;
    g->cnt[g->col[c][rr]]--; g->col[c][rr] = S_H1; g->cnt[S_H1]++;
  }
}

// ---------------------------------------------------------------- stats
typedef struct {
  double n, total, sumsq, maxwin_hits, hits;
  double base_win, trom_win, scat_win, fs_win[3], cap_loss;
  double base_hits, trom_cnt, trig[3], tumbles, steps_hist[16];
  double fs_n, fs_spins, fs_retrig, fs_caps, fs_lastcall_win, fs_final_lvl[MAXLVL], fs_total;
  double fs_lastcall_lvl;
  double hist_n[NHIST], hist_w[NHIST];
} stats_t;

static const double HEDGES[NHIST - 1] = {0, 1, 2, 5, 10, 20, 50, 100, 250, 500, 1000, 2500, 5000, 0};
static inline int hbucket(double w) {
  if (w <= 0) return 0;
  if (w >= MAXWIN - 1e-6) return NHIST - 1;
  int b = 1;
  while (b < NHIST - 2 && w >= HEDGES[b]) b++;
  return b;
}

static double tumble_seq(rng_t *r, grid_t *g, const mode_t_ *m, int *level, int *caps, int lastcall, int *steps) {
  double win = 0; int st = 0;
  for (;;) {
    uint32_t mask;
    double p = eval_pays(g, &mask);
    if (p == 0) break;
    win += p * METER[*level];
    st++;
    remove_winners(g, mask);
    if (*level < LMAX) (*level)++;
    for (int c = 0; c < NCOLS; c++) fill_col(r, g, c, m, lastcall, level, caps);
  }
  *steps = st;
  return win;
}

// Free spins. prior = amount already won in this round (for the max win cap).
static double run_fs(rng_t *r, int spins, int level, int mi, double prior, stats_t *S, int *capped) {
  const mode_t_ *m = &MODE[mi];
  int caps = 0, remaining = spins, played = 0, steps;
  double total = 0;
  *capped = 0;
  while (remaining > 0) {
    int lastcall = (remaining == 1);
    remaining--;
    played++;
    grid_t g;
    if (lastcall) {
      level += caps; if (level > LMAX) level = LMAX;
      S->fs_caps += caps; caps = 0;
      S->fs_lastcall_lvl += level;
      do gen_raw(r, &g, m, 1); while (!has_win(&g));
      land_all(r, &g, m, &level, &caps);
      double w = tumble_seq(r, &g, m, &level, &caps, 1, &steps);
      total += w; S->fs_lastcall_win += w;
    } else {
      gen_raw(r, &g, m, 0);
      land_all(r, &g, m, &level, &caps);
      total += tumble_seq(r, &g, m, &level, &caps, 0, &steps);
      int add = RETRIG[count_sc(&g)];
      if (add) { remaining += add; S->fs_retrig++; }
    }
    if (prior + total >= MAXWIN) { total = MAXWIN - prior; *capped = 1; break; }
  }
  S->fs_n++; S->fs_spins += played; S->fs_final_lvl[level]++; S->fs_total += total;
  return total;
}

static void natural_round(rng_t *r, int mi, int playfs, stats_t *S) {
  const mode_t_ *m = &MODE[mi];
  grid_t g;
  gen_raw(r, &g, m, 0);
  int trom = rand_below(r, TROM_DEN) < TROM_NUM;
  if (trom) { apply_trom(r, &g); S->trom_cnt++; }
  int level = 0, caps = 0, steps;
  land_all(r, &g, m, &level, &caps);
  double w = tumble_seq(r, &g, m, &level, &caps, 0, &steps);
  S->tumbles += steps; S->steps_hist[steps < 15 ? steps : 15]++;
  if (w > 0) S->base_hits++;
  if (trom) S->trom_win += w; else S->base_win += w;
  int nsc = count_sc(&g);
  double sp = SCATPAY[nsc];
  S->scat_win += sp;
  double fsw = 0; int capped = 0;
  if (nsc >= 3) {
    int t = nsc == 3 ? 0 : nsc == 4 ? 1 : 2;
    S->trig[t]++;
    if (playfs) {
      fsw = run_fs(r, FS_SPINS[t], FS_START[t], FS_MODE[t], w + sp, S, &capped);
      S->fs_win[t] += fsw;
    }
  }
  double tot = w + sp + fsw;
  if (tot > MAXWIN) S->cap_loss += tot - MAXWIN;
  if (tot >= MAXWIN - 1e-6) { tot = MAXWIN; S->maxwin_hits++; }
  if (tot > 0) S->hits++;
  S->n++; S->total += tot; S->sumsq += tot * tot;
  int b = hbucket(tot); S->hist_n[b]++; S->hist_w[b] += tot;
}

static void bonus_round(rng_t *r, int spins, int start, int mi, stats_t *S) {
  int capped;
  double tot = run_fs(r, spins, start, mi, 0, S, &capped);
  if (tot >= MAXWIN - 1e-6) { tot = MAXWIN; S->maxwin_hits++; }
  if (tot > 0) S->hits++;
  S->n++; S->total += tot; S->sumsq += tot * tot;
  int b = hbucket(tot); S->hist_n[b]++; S->hist_w[b] += tot;
}

// ---------------------------------------------------------------- threads
typedef struct { int kind; uint64_t n, seed; stats_t S; } job_t;
enum { K_BASE, K_HUNT, K_BUYFS, K_BUYHH, K_FS4, K_BASENF, K_HUNTNF };

static void *worker(void *arg) {
  job_t *j = arg;
  rng_t r; uint64_t sm = j->seed;
  for (int i = 0; i < 4; i++) r.s[i] = splitmix(&sm);
  for (uint64_t i = 0; i < j->n; i++) {
    switch (j->kind) {
      case K_BASE: natural_round(&r, M_BASE, 1, &j->S); break;
      case K_HUNT: natural_round(&r, M_HUNT, 1, &j->S); break;
      case K_BASENF: natural_round(&r, M_BASE, 0, &j->S); break;
      case K_HUNTNF: natural_round(&r, M_HUNT, 0, &j->S); break;
      case K_BUYFS: bonus_round(&r, BUY_SPINS[0], BUY_START[0], BUY_MODE[0], &j->S); break;
      case K_BUYHH: bonus_round(&r, BUY_SPINS[1], BUY_START[1], BUY_MODE[1], &j->S); break;
      case K_FS4: bonus_round(&r, FS_SPINS[1], FS_START[1], FS_MODE[1], &j->S); break;
    }
  }
  return NULL;
}

static void merge(stats_t *a, const stats_t *b) {
  const double *pb = (const double *)b; double *pa = (double *)a;
  for (size_t i = 0; i < sizeof(stats_t) / sizeof(double); i++) pa[i] += pb[i];
}

static void print_arr(const char *k, const double *a, int n, int last) {
  printf("  \"%s\": [", k);
  for (int i = 0; i < n; i++) printf("%s%.17g", i ? ", " : "", a[i]);
  printf("]%s\n", last ? "" : ",");
}

int main(int argc, char **argv) {
  if (argc < 4) { fprintf(stderr, "usage: %s cfg mode n [seed] [threads]\n", argv[0]); return 1; }
  load_cfg(argv[1]);
  const char *mode = argv[2];
  uint64_t n = (uint64_t)strtod(argv[3], NULL);
  uint64_t seed = argc > 4 ? strtoull(argv[4], NULL, 10) : 1;
  int th = argc > 5 ? atoi(argv[5]) : 2;
  int kind = !strcmp(mode, "base") ? K_BASE : !strcmp(mode, "hunt") ? K_HUNT : !strcmp(mode, "buy_fs") ? K_BUYFS
           : !strcmp(mode, "buy_hh") ? K_BUYHH : !strcmp(mode, "fs4") ? K_FS4
           : !strcmp(mode, "basenf") ? K_BASENF : !strcmp(mode, "huntnf") ? K_HUNTNF : -1;
  if (kind < 0) { fprintf(stderr, "bad mode\n"); return 1; }
  job_t *jobs = calloc(th, sizeof(job_t));
  pthread_t *t = calloc(th, sizeof(pthread_t));
  for (int i = 0; i < th; i++) {
    jobs[i].kind = kind; jobs[i].n = n / th + (i < (int)(n % th));
    jobs[i].seed = seed * 0x9E3779B97F4A7C15ull + (uint64_t)(i + 1) * 0xD1B54A32D192ED03ull;
    pthread_create(&t[i], NULL, worker, &jobs[i]);
  }
  stats_t S; memset(&S, 0, sizeof S);
  for (int i = 0; i < th; i++) { pthread_join(t[i], NULL); merge(&S, &jobs[i].S); }

  double cost = (kind == K_BASE || kind == K_BASENF) ? 1 : (kind == K_HUNT || kind == K_HUNTNF) ? HUNT_COST : kind == K_BUYFS ? BUY_COST[0]
              : kind == K_BUYHH ? BUY_COST[1] : 1;
  double mean = S.total / S.n, var = S.sumsq / S.n - mean * mean, sd = sqrt(var > 0 ? var : 0);
  printf("{\n  \"mode\": \"%s\",\n  \"n\": %.0f,\n  \"seed\": %llu,\n  \"cost\": %g,\n", mode, S.n, (unsigned long long)seed, cost);
  printf("  \"meanWin\": %.10g,\n  \"rtp\": %.10g,\n  \"rtpSE\": %.10g,\n  \"sd\": %.10g,\n", mean, mean / cost, sd / sqrt(S.n) / cost, sd);
  printf("  \"hitRate\": %.10g,\n  \"maxWinHits\": %.0f,\n", S.hits / S.n, S.maxwin_hits);
  printf("  \"baseWin\": %.17g,\n  \"tromWin\": %.17g,\n  \"scatWin\": %.17g,\n  \"capLoss\": %.17g,\n", S.base_win, S.trom_win, S.scat_win, S.cap_loss);
  print_arr("fsWin", S.fs_win, 3, 0);
  print_arr("trig", S.trig, 3, 0);
  printf("  \"baseHits\": %.0f,\n  \"tromCount\": %.0f,\n  \"tumbles\": %.0f,\n", S.base_hits, S.trom_cnt, S.tumbles);
  print_arr("stepsHist", S.steps_hist, 16, 0);
  printf("  \"fsN\": %.0f,\n  \"fsSpins\": %.0f,\n  \"fsRetrig\": %.0f,\n  \"fsCaps\": %.0f,\n  \"fsLastCallWin\": %.17g,\n  \"fsLastCallLvl\": %.17g,\n  \"fsTotal\": %.17g,\n",
         S.fs_n, S.fs_spins, S.fs_retrig, S.fs_caps, S.fs_lastcall_win, S.fs_lastcall_lvl, S.fs_total);
  print_arr("fsFinalLevel", S.fs_final_lvl, LMAX + 1, 0);
  print_arr("histN", S.hist_n, NHIST, 0);
  print_arr("histW", S.hist_w, NHIST, 1);
  printf("}\n");
  return 0;
}

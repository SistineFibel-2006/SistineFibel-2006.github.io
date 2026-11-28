# DP 一则 ARC065 F

### 题意

给定长为 N 的 `01` 串 S 和 M 次操作，每次操作可任意重排区间 [l_k, r_k] 内的字符，保证 l_1 \le l_2 \le \dots \le l_M。求操作后能得到的不同 `01` 串个数，对 10^9+7 取模（N, M \le 3000）。

### 思路

由于操作左端点单调不减，处理完所有满足 l_k \le i 的操作后，位置 i 将被彻底固定，不再受后续操作影响。定义每个位置 i 在被固定前能触及的最右边界：

$$R_i = \max\left(i,\ \max_{l_k \le i} r_k\right)$$

显然 R_i 单调不减，可用前缀最大值在 O(N + M) 内预处理。

从左到右依次确定最终串 T 的每一位，可以将过程视为一个**字符池**：

- 在确定 T[i] 前，原串前缀 S[1 \dots R_i] 的字符已全部进入池中，且前 i - 1 位已消耗 T[1 \dots i - 1]。
- 后续操作均满足 l_k > i，无法影响 [1, i]；而此前所有操作的右端点均不超过 R_i，下标大于 R_i 的字符尚未进入池中。

因此，目标串 T 合法**当且仅当** T 与 S 中 `1` 的总数相同，且对任意 i \in [1, N]，T[1 \dots i] 是 S[1 \dots R_i] 的子多重集。设 x_i 为 T[1 \dots i] 中 `1` 的个数，c_1(R_i), c_0(R_i) 分别为 S[1 \dots R_i] 中 `1` 和 `0` 的个数，则限制等价于：

$$\max\big(0,\ i - c_0(R_i)\big) \le x_i \le \min\big(i,\ c_1(R_i)\big)$$

### DP 设计

直接对合法的最终串 T（即合法的前缀 `1` 个数序列 \{x_i\}）计数，天然不重不漏。

- **状态**：dp[i][j] 表示已确定 T[1 \dots i] 且其中恰有 j 个 `1` 的方案数。

- **初值**：dp[0][0] = 1。

- **转移**：枚举 i = 1 \dots N，仅对合法区间 j \in [\max(0, i - c_0(R_i)),\ \min(i, c_1(R_i))] 转移：

  $$dp[i][j] = dp[i-1][j] + dp[i-1][j-1]$$

  范围外的状态保持为 0。

- **答案**：dp[N][c_1(N)]。

### 复杂度

- **时间复杂度**：O(N^2 + M)
- **空间复杂度**：O(N)（滚动数组）

### 代码
```cpp
void solve() {
  INT(N, M);
  STR(S);
  V<ll> R(N);
  iota(all(R), 0);
  rep(i, M) {
    LL(l, r);
    --l, --r;
    chmax(R[l], r);
  }
  rep(i, 1, N) chmax(R[i], R[i - 1]);
  V<ll> pre(N, 0);
  rep(i, N) pre[i] = (S[i] == '1');
  pre = xk::cumsum(pre, 0);
  V<mm> f(N + 1, 0);
  f[0] = 1;
  rep(i, N) {
    V<mm> nf(N + 1, 0);
    int len = i + 1;
    int c1 = pre[R[i]], c0 = R[i] + 1 - c1;
    int lo = max<int>(0ll, len - c0), hi = min<int>(len, c1);
    rep(j, lo, hi + 1) {
      mm now = f[j];
      if(j > 0) now += f[j - 1];
      nf[j] = now;
    }
    swap(f, nf);
  }

  wt(f[pre.back()].val());
}
```


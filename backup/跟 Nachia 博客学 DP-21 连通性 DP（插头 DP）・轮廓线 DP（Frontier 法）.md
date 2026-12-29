# 跟 Nachia 博客学 DP-21 连通性 DP（插头 DP）・轮廓线 DP（Frontier 法）

---

在日语竞プロ语境下，这两个概念合称为 **連結性 DP（連結 DP）・フロンティア法（Frontier 法）**，分别对应中文语境里的**插头 DP（连通性 DP）**与**轮廓线 DP**。

两者并不是完全并列的关系，而是**“转移框架”与“状态设计”**的关系：

| | 只管局部（普通轮廓线 DP） | 要管全局连通（连通性 DP / 插头 DP） |
| :--- | :--- | :--- |
| **看方块（$H$ 个位置）** | 骨牌铺砌、局部网格染色 | **连通块问题**（最小表示法存连通块编号） |
| **看分割边（$H+1$ 个位置）** | （较少见） | **路径 / 回路问题**（括号表示法存 `0/1/2`） |

一句话判断使用场景：网格有一边很窄（通常 $H \le 12$），如果只关心局部覆盖，用普通轮廓线 DP；如果要求**全局连成一片**（不能断成两截、不能提前画成小圈），就必须维护连通性。

---

## 一、轮廓线 DP（Frontier 法）

以经典的 $1 \times 2$ 骨牌铺满 $H \times W$ 网格为例。

在一维（$1 \times W$）上，从左到右逐格决策时，我们只需在第 $c-1$ 格和第 $c$ 格之间画一条竖直分界线，记录“有没有砖跨过分界线伸出来（`0/1`）”。

升到二维（$H \times W$）后，如果一口气决策一整列，单步转移复杂度高达 $O(4^H)$。轮廓线 DP 的核心思想是**把分界线折弯，退回到一维的“逐格决策”**：按列从左到右、每列从上到下（或按行，**谁短就把谁放内层**）逐格推进。

![轮廓线 DP 示意图](https://i.ibb.co/9mRd5Jdx/DP.jpg)

* 折弯的分界线就是**轮廓线**，状态 $S$ 只记录每行最前面那 $H$ 个格子的占用情况（$2^H$ 种）。
* 决策格子 `A` 时，若横放则盖住 `B`，若竖放则向下伸出盖住 `C`——由于铺骨牌只关心 `C` 满没满，竖着伸出的状态直接吸收进 `C` 的 `0/1` 里即可，单步转移降至 $O(1)$，总复杂度 $O(H W \cdot 2^H)$。

---

## 二、连通性 DP（插头 DP）

当问题涉及**全局连通**（如带孔洞的形状、螺旋状、单一哈密顿回路）时，只记 `0/1` 无法区分“两条线合并”还是“同一条线首尾相接提前闭环”，必须在轮廓线上记录**连通等价类**。

### 1. 括号表示法（看分割边，用于路径 / 回路）
在网格画圈问题中，轮廓线切过 $H$ 条竖边 + 折弯处 $1$ 条横边，共 $H+1$ 条边（即 $H+1$ 个**插头**）。
由于平面上路径不能交叉，穿过轮廓线的未闭合线段端点必然构成**合法括号序列**：
* `0`：无插头；
* `1`：左括号 `(`（某条连通路径的左端点）；
* `2`：右括号 `)`（某条连通路径的右端点）。

当输入插头为 `(1, 2)` 时说明是同一条线的两头，接上会提前成环（仅在最后一格合法）；为 `(1, 1)` 或 `(2, 2)` 时合并两条路径，并向对应方向扫描修改匹配的括号。

### 2. 最小表示法（看方块，用于连通块）
在网格连通块问题中，一个连通块在轮廓线上可能有超过 $2$ 个格子，括号表示法失效。此时回到维护 $H$ 个格子的框架，用整数数组 $a$ 记录每个格子的**连通块编号**（`0` 表示白格，正整数表示所属连通块 ID）。

每次转移后做一次 **`normalize`（最小表示法规范化）**：从头到尾扫描数组，`0` 不动，将出现过的正整数按**首次出现顺序**重新编号为 $1, 2, 3, \dots$（例如 `[0, 5, 2, 5]` $\to$ `[0, 1, 2, 1]`）。

`normalize` 有一举两得的作用：
1. **等价状态去重**：内部编号不同但连通结构相同的状态会归一为同一个键，直接合并计数。
2. **直接数连通块个数**：规范化后，数组中的最大值 $\max(a)$ 就是当前轮廓线上存活的连通块数量。

---

## 例题：网格连通块计数

**题意**（Nachia 博客原例）：
给定 $N \times M$ 的网格（$N$ 很小），选出至少 $1$ 个格子涂黑，要求所有黑格**四连通**（构成唯一一个连通块），求方案数（对 $10^9 + 7$ 取模）。

### 状态设计

按列从左到右、每列从上到下逐格推进。设 $\text{dp}[a]$ 表示当前轮廓线状态为长度为 $N$ 的数组 $a$ 时的方案数。除普通的最小表示数组外，设两个特殊状态：
* `EMPTY`（全 `0`）：此前尚未涂过任何黑格。
* `DONE`（全 `-1`）：此前已经形成了一个完整的连通块并彻底结束，后续所有格子只能涂白。

### 转移与剪枝

处理当前格 $(r, c)$ 时，记左方格状态为 $l = a[r]$，上方格状态为 $u = a[r-1]$（若 $r = 0$ 则 $u = 0$）：

1. **当前格涂白（`0`）**：
   因为即将覆写 $a[r]$，左方格所属的连通块 $l$ 可能会滑出轮廓线。检查轮廓线其余位置是否还存在编号 $l$：
   * 若 $l = 0$，或其余位置仍存在 $l$：连通块未断，直接令 $a[r] = 0$ 并 `normalize`。
   * 若 $l > 0$ 且其余位置**不存在 $l$**，同时轮廓线上**没有任何其他黑格**：说明这是全图唯一的连通块且已完整结束，合法转移到 `DONE`。
   * 否则（$l$ 彻底消失，但轮廓线上还有其他连通块）：全图注定不连通，**非法直接丢弃**。

2. **当前格涂黑**：
   按 $(u, l)$ 是否为黑格分 4 种情况更新，随后执行 `normalize`：
   * $u = 0, l = 0$：新开一个临时编号 $N + 1$。
   * $u = 0, l > 0$：继承左边，$a[r] = l$。
   * $u > 0, l = 0$：继承上边，$a[r] = u$。
   * $u > 0, l > 0$：**合并连通块**，令 $a[r] = u$，并将数组中所有等于 $l$ 的元素全部改为 $u$。

### 最终答案

由于中间过程已经剪掉了所有“中途断开产生孤岛”的非法状态，扫完整个网格后，只需累加 `DONE` 以及所有满足 $\max(a) = 1$ 的状态即可。

### 参考代码

直接使用 `map<vector<int>, long long>` 存储状态，省去位运算压缩，逻辑清晰易调试：

```cpp
#include <iostream>
#include <vector>
#include <map>
#include <algorithm>
using namespace std;

const int MOD = 1e9 + 7;

// 最小表示法规范化：正整数按首次出现顺序重编号为 1, 2, 3...
vector<int> normalize(vector<int> a) {
    int n = a.size();
    vector<int> mp(n + 2, 0);
    int nxt = 1;
    for (int& x : a) {
        if (x > 0) {
            if (!mp[x]) mp[x] = nxt++;
            x = mp[x];
        }
    }
    return a;
}

int main() {
    int N, M;
    cin >> N >> M;

    const vector<int> EMPTY(N, 0);  // 全 0：还没涂过任何黑格
    const vector<int> DONE(N, -1);  // 全 -1：已经结束了一个完整连通块

    map<vector<int>, long long> dp;
    dp[EMPTY] = 1;

    for (int c = 0; c < M; ++c) {
        for (int r = 0; r < N; ++r) {
            map<vector<int>, long long> ndp;

            for (const auto& [a, val] : dp) {
                if (val == 0) continue;

                if (a == DONE) {
                    ndp[DONE] = (ndp[DONE] + val) % MOD;
                    continue;
                }

                if (a == EMPTY) {
                    ndp[EMPTY] = (ndp[EMPTY] + val) % MOD;
                    auto na = a;
                    na[r] = 1;
                    ndp[na] = (ndp[na] + val) % MOD;
                    continue;
                }

                int l = a[r];
                int u = (r > 0 ? a[r - 1] : 0);

                // 选项 A：当前格涂白
                {
                    bool l_elsewhere = false;
                    bool other_comp = false;
                    for (int i = 0; i < N; ++i) {
                        if (i == r) continue;
                        if (a[i] > 0) other_comp = true;
                        if (l > 0 && a[i] == l) l_elsewhere = true;
                    }

                    if (l == 0 || l_elsewhere) {
                        auto na = a;
                        na[r] = 0;
                        auto key = normalize(na);
                        ndp[key] = (ndp[key] + val) % MOD;
                    } else if (!other_comp) {
                        ndp[DONE] = (ndp[DONE] + val) % MOD;
                    }
                }

                // 选项 B：当前格涂黑
                {
                    auto na = a;
                    if (l == 0 && u == 0) {
                        na[r] = N + 1;
                    } else if (l > 0 && u == 0) {
                        na[r] = l;
                    } else if (l == 0 && u > 0) {
                        na[r] = u;
                    } else {
                        na[r] = u;
                        for (int& x : na) {
                            if (x == l) x = u;
                        }
                    }
                    auto key = normalize(na);
                    ndp[key] = (ndp[key] + val) % MOD;
                }
            }
            dp = move(ndp);
        }
    }

    long long ans = 0;
    for (const auto& [a, val] : dp) {
        if (a == EMPTY) continue;
        if (a == DONE || *max_element(a.begin(), a.end()) == 1) {
            ans = (ans + val) % MOD;
        }
    }

    cout << ans << "\n";
    return 0;
}
```

---

> **优化**：如果 $M$ 很大（或卡常数），可以先用 DFS/BFS 预处理出所有合法的轮廓线状态编号 `0 ~ K-1` 及转移表 `nxt[id][r][0/1]`，将主循环变成纯 $O(1)$ 查表；若 $M \le 10^{18}$，则进一步建出列转移矩阵套矩阵快速幂（或 Berlekamp-Massey + Bostan-Mori）加速。

---

## 例1: yukicoder 1561 网格连通性计数（轮廓线 DP + 分层自动机 + BM）

### 核心思路

题目给定 $N \times M$ 的网格，其中行数 $N \le 9$ 很小，列数 $M \le 10^{18}$ 极大，求将若干格子染黑使得所有黑格构成**恰好一个**四连通块的方案数（对 $10^9 + 7$ 取模）。

1. **轮廓线 DP（最小表示法）**
   由于行数 $N$ 很小，将轮廓线竖着切在短边上，**一列一列从左往右**推进，在每一列内部**从上往下**逐格决策（$r = 0 \to N - 1$）。
   准备决策第 $r$ 行时，长度为 $N$ 的轮廓线数组 $A$ 中：
   * $A[0 \dots r-1]$ 记录**当前列**已填好的前 $r$ 行（正上方格子为 $u = A[r-1]$）；
   * $A[r \dots N-1]$ 记录**上一列**尚未覆盖的后 $N - r$ 行（正左边格子为 $l = A[r]$）。

   用 $0$ 表示白格，正整数 $1, 2, \dots$ 按首次出现顺序标号表示黑格所属的连通块（最小表示）。额外引入两个特殊状态：
   * `EMPTY`（全 $0$）：尚未放过任何黑格；
   * `DONE`（全 $-1$）：场上唯一的黑格连通块已经完全封闭，后续只能涂白，不能再涂黑。

2. **Cayley-Hamilton 定理 + BM 线性递推**
   因为每一列的转移规则完全固定且与列号无关，设列末（$r = 0$）的合法状态总数为 $K_0$，则每推进一列等价于乘以一个固定的 $K_0 \times K_0$ 转移矩阵 $T$。设初始向量为 $v$、合法答案提取向量为 $u$，则 $N \times M$ 网格的答案序列满足：
   $$a_M = u^T T^M v$$
   由 Cayley-Hamilton 定理，$\{a_m\}$ 必然满足一个阶数 $d \le K_0$ 的常系数齐次线性递推：
   $$a_m = \sum_{i=1}^{d} c_i a_{m-i} \quad (m \ge d)$$
   因此只需：
   1. 预处理出合法状态转移表（自动机）；
   2. 用纯数组 $O(1)$ 查表跑出前 $L = \min(M, 2K_0 + 5)$ 项作为前缀；
   3. 用 Berlekamp-Massey 求出递推系数 $c_1, \dots, c_d$，再用 Kitamasa 多项式快速幂在 $O(d^2 \log M)$ 内外推第 $M$ 项。

---

### 关键优化与

* **按行分层建自动机**
  BFS 预处理与 $M$ 无关，目标是搜出所有真正可达的合法状态并建出转移表 `nxt[r][id][0/1]`（`0` 表示涂白，`1` 表示涂黑，非法记为 `-1`）。
  队列必须存二元组 `(r, id)`，严格按 $r \to (r + 1) \bmod N$ 推进。如果所有行共用一个状态池、对每个状态枚举所有 $r$ 扩展，会打破二维平面的不交叉限制，搜出大量类似 `[1, 2, 1, 2]` 的不可达交叉状态，导致状态数 $K$ 从两千暴涨到上万，使 $O(N K^2)$ 的前缀 DPTLE。
* **一些不必要的常数优化**
  网格上下翻转等价。每次走完一列回到 $r = 0$ 时，将状态 $A$ 与其翻转后的最小表示取字典序较小者合并（`canonical`）。$N = 9$ 时，列末状态数 $K_0$ 会从约 $2190$ 直接砍半至约 $1120$，前缀长度 $L$ 减半，DP 与 BM 的耗时缩减为原来的约 $\frac{1}{4}$。

---

### 复杂度分析

设列末状态数为 $K_0$，实际最短递推阶数为 $d$（$d \le K_0$）：
* **前缀 DP**：$O(N K_0^2)$
* **BM 拟合**：$O(K_0 d)$
* **线性递推外推**：$O(d^2 \log M)$

---

```cpp
V<ll> normalize(V<ll> A) {
  ll N = sz(A);
  V<ll> mp(N + 2, 0);
  ll po = 0;
  each(x, A) {
    if (x > 0) {
      if (!mp[x]) mp[x] = ++po;
      x = mp[x];
    }
  }
  return A;
}

V<ll> canonical(V<ll> A) {
  A = normalize(A);
  auto B = A;
  reverse(all(B));
  B = normalize(B);
  return min(A, B);
}

void solve() {
  LL(N, M);
  const V<ll> EMPTY(N, 0), DONE(N, -1);

  V<map<V<ll>, ll>> id_(N);
  V<V<V<ll>>> S(N);
  V<V<AR<ll, 2>>> nxt(N);
  queue<pll> q;

  auto get = [&](ll r, const V<ll>& A) -> ll {
    auto it = id_[r].find(A);
    if (it != id_[r].end()) return it->second;
    ll id = sz(S[r]);
    id_[r][A] = id;
    S[r].push(A);
    nxt[r].push(AR<ll, 2>{-1, -1});
    q.push({r, id});
    return id;
  };

  ll id_empty = get(0, EMPTY);

  // 1. 按行分层 BFS 预处理自动机
  while (sz(q) != 0) {
    auto [r, id] = q.front();
    q.pop();
    ll nr = (r + 1 == N ? 0 : r + 1);
    V<ll> A = S[r][id];

    auto tonext = [&](V<ll> NA) -> ll {
      if (NA == EMPTY || NA == DONE) return get(nr, NA);
      return get(nr, nr == 0 ? canonical(NA) : normalize(NA));
    };

    if (A == DONE) {
      nxt[r][id][0] = tonext(DONE);
      continue;
    }
    if (A == EMPTY) {
      nxt[r][id][0] = tonext(EMPTY);
      auto NA = A;
      NA[r] = 1;
      nxt[r][id][1] = tonext(NA);
      continue;
    }

    ll l = A[r], u = (r > 0 ? A[r - 1] : 0);

    // (0) 涂白
    {
      bool le = false, o = false;
      rep(i, N) {
        if (i == r) continue;
        if (A[i] > 0) o = true;
        if (l > 0 && A[i] == l) le = true;
      }
      if (l == 0 || le) {
        auto NA = A;
        NA[r] = 0;
        nxt[r][id][0] = tonext(NA);
      } else if (!o) {
        nxt[r][id][0] = tonext(DONE);
      }
    }

    // (1) 涂黑
    {
      auto NA = A;
      if (l == 0 && u == 0)
        NA[r] = N + 1;
      else if (l > 0 && u == 0)
        NA[r] = l;
      else if (l == 0 && u > 0)
        NA[r] = u;
      else {
        NA[r] = u;
        each(x, NA)
          if (x == l) x = u;
      }
      nxt[r][id][1] = tonext(NA);
    }
  }

  // 2. 标记列末合法状态，跑出前 L 项
  ll K0 = sz(S[0]);
  V<bool> is(K0, false);
  rep(id, K0) {
    if (S[0][id] == EMPTY) continue;
    if (S[0][id] == DONE || *max_element(all(S[0][id])) == 1) {
      is[id] = true;
    }
  }

  ll L = min(M, 2LL * K0 + 5);
  V<mm> f(K0, 0);
  f[id_empty] = 1;

  V<mm> pre;
  pre.reserve(L);

  rep(c, L) {
    rep(r, N) {
      ll nr = (r + 1 == N ? 0 : r + 1);
      V<mm> nf(sz(S[nr]), 0);
      rep(id, sz(S[r])) {
        if (f[id] == 0) continue;
        ll t0 = nxt[r][id][0], t1 = nxt[r][id][1];
        if (t0 != -1) nf[t0] += f[id];
        if (t1 != -1) nf[t1] += f[id];
      }
      swap(f, nf);
    }
    mm ans = 0;
    rep(id, K0) {
      if (is[id]) ans += f[id];
    }
    pre.push(ans);
  }

  // 3. BM + 线性递推外推第 M-1 项（0-indexed）
  wt(xk::extrapolate_kth(pre, M - 1).val());
}
```

附一个 BM 代码：（注意该模板需要取模类）

```cpp
#pragma once
#include "../base.hpp"

namespace xk {
/** @brief Finds the shortest linear recurrence fitting a sequence over a field, O(n^2).
 * 中文：在域上求拟合给定数列的最短线性递推，复杂度 O(n^2)。
 * @details Use a prime-modulus modint. Returns c with a[i]=sum(c[j]*a[i-1-j]).
 * 中文：建议使用质数模数的 modint；返回 c，满足 a[i]=sum(c[j]*a[i-1-j])。
 * The result fits the supplied prefix; extrapolation requires a valid recurrence assumption.
 * 中文：结果保证拟合给定前缀；外推后续项需要数列确实满足该递推的依据。
 * Empty/all-zero input returns an empty recurrence. Division by nonzero values must be exact.
 * 中文：空序列或全零序列返回空递推；类型必须支持非零元素的精确除法。 */
template<class Range>
auto berlekamp_massey(const Range& values) {
    using T = decay_t<decltype(*begin(values))>;
    vector<T> a(begin(values), end(values)), c{T(1)}, b{T(1)};
    // c stores the connection polynomial 1+c[1]x+...; returned recurrence coefficients have opposite signs.
    // 中文：c 存连接多项式 1+c[1]x+...，最终递推系数要取相反数。
    int length = 0, shift = 1;
    T last = T(1);
    for (int i = 0; i < (int)a.size(); ++i) {
        // Discrepancy: actual value minus the current prediction; zero means no repair is needed.
        // 中文：差异量等于实际值减当前预测值；为零则无需修正。
        T delta = a[i];
        for (int j = 1; j <= length; ++j) delta += c[j] * a[i-j];
        if (delta == T(0)) { ++shift; continue; }
        auto previous = c;
        // Shift the saved failed model so its known discrepancy aligns here, then cancel delta.
        // 中文：平移保存的旧模型，让其已知差异与当前项对齐，再按比例消去 delta。
        T scale = delta / last;
        if (c.size() < b.size() + shift) c.resize(b.size() + shift, T(0));
        for (int j = 0; j < (int)b.size(); ++j) c[j+shift] -= scale * b[j];
        // A failure with 2L<=i forces new length i+1-L; save the previous model for later repairs.
        // 中文：2L<=i 时的失配迫使阶数增至 i+1-L，并保存修正前模型供后续使用。
        if (2 * length <= i) {
            length = i + 1 - length;
            b = std::move(previous); last = delta; shift = 1;
        } else ++shift;
    }
    c.resize(length + 1, T(0));
    c.erase(c.begin());
    for (auto& value : c) value = -value;
    return c;
}
} // namespace xk

#pragma once
#include "BerlekampMassey.hpp"

namespace xk {
/** @brief Computes the zero-based k-th term by polynomial reduction, O(d^2 log(k+1)).
 * 中文：通过多项式约简计算从 0 编号的第 k 项，复杂度 O(d^2 log(k+1))。
 * @details c defines a[n]=c[0]*a[n-1]+...+c[d-1]*a[n-d]; initial must contain at least d terms.
 * 中文：c 定义 a[n]=c[0]*a[n-1]+...+c[d-1]*a[n-d]；initial 至少提供 d 项。
 * Empty c denotes the identically zero sequence. Uses only addition and multiplication.
 * 中文：空 c 表示恒零序列；计算仅需加法和乘法。 */
template<class Initial, class Coefficients>
auto linear_recurrence_kth(const Initial& initial, const Coefficients& coefficients, uint64_t k) {
    using T = decay_t<decltype(*begin(initial))>;
    vector<T> a(begin(initial), end(initial)), c(begin(coefficients), end(coefficients));
    int d = (int)c.size();
    assert(a.size() >= c.size());
    if (!d) return T(0);
    if (k < a.size()) return a[(size_t)k];
    auto multiply = [&](const vector<T>& lhs, const vector<T>& rhs) {
        vector<T> product(2*d-1, T(0));
        for (int i=0; i<d; ++i) for (int j=0; j<d; ++j) product[i+j] += lhs[i]*rhs[j];
        for (int i=2*d-2; i>=d; --i)
            for (int j=1; j<=d; ++j) product[i-j] += product[i]*c[j-1];
        product.resize(d); return product;
    };
    vector<T> result(d, T(0)), power(d, T(0)); result[0] = T(1);
    if (d==1) power[0]=c[0]; else power[1]=T(1);
    while (k) {
        if (k&1) result=multiply(result,power);
        k>>=1;
        if (k) power=multiply(power,power);
    }
    T answer = T(0);
    for (int i=0; i<d; ++i) answer += result[i]*a[i];
    return answer;
}
/** @brief Fits a recurrence with BM and extrapolates its k-th term.
 * 中文：用 BM 拟合递推并外推第 k 项；适用条件同 berlekamp_massey。 */
template<class Range>
auto extrapolate_kth(const Range& prefix, uint64_t k) {
    return linear_recurrence_kth(prefix, berlekamp_massey(prefix), k);
}
} // namespace xk

```


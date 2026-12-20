// app/lib/fflate.js
var u8 = Uint8Array;
var u16 = Uint16Array;
var i32 = Int32Array;
var fleb = new u8([
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  1,
  1,
  1,
  1,
  2,
  2,
  2,
  2,
  3,
  3,
  3,
  3,
  4,
  4,
  4,
  4,
  5,
  5,
  5,
  5,
  0,
  /* unused */
  0,
  0,
  /* impossible */
  0
]);
var fdeb = new u8([
  0,
  0,
  0,
  0,
  1,
  1,
  2,
  2,
  3,
  3,
  4,
  4,
  5,
  5,
  6,
  6,
  7,
  7,
  8,
  8,
  9,
  9,
  10,
  10,
  11,
  11,
  12,
  12,
  13,
  13,
  /* unused */
  0,
  0
]);
var clim = new u8([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
var freb = function(eb, start) {
  var b = new u16(31);
  for (var i2 = 0; i2 < 31; ++i2) {
    b[i2] = start += 1 << eb[i2 - 1];
  }
  var r = new i32(b[30]);
  for (var i2 = 1; i2 < 30; ++i2) {
    for (var j = b[i2]; j < b[i2 + 1]; ++j) {
      r[j] = j - b[i2] << 5 | i2;
    }
  }
  return { b, r };
};
var _a = freb(fleb, 2);
var fl = _a.b;
var revfl = _a.r;
fl[28] = 258, revfl[258] = 28;
var _b = freb(fdeb, 0);
var fd = _b.b;
var revfd = _b.r;
var rev = new u16(32768);
for (i = 0; i < 32768; ++i) {
  x = (i & 43690) >> 1 | (i & 21845) << 1;
  x = (x & 52428) >> 2 | (x & 13107) << 2;
  x = (x & 61680) >> 4 | (x & 3855) << 4;
  rev[i] = ((x & 65280) >> 8 | (x & 255) << 8) >> 1;
}
var x;
var i;
var hMap = (function(cd, mb, r) {
  var s = cd.length;
  var i2 = 0;
  var l = new u16(mb);
  for (; i2 < s; ++i2) {
    if (cd[i2])
      ++l[cd[i2] - 1];
  }
  var le = new u16(mb);
  for (i2 = 1; i2 < mb; ++i2) {
    le[i2] = le[i2 - 1] + l[i2 - 1] << 1;
  }
  var co;
  if (r) {
    co = new u16(1 << mb);
    var rvb = 15 - mb;
    for (i2 = 0; i2 < s; ++i2) {
      if (cd[i2]) {
        var sv = i2 << 4 | cd[i2];
        var r_1 = mb - cd[i2];
        var v = le[cd[i2] - 1]++ << r_1;
        for (var m = v | (1 << r_1) - 1; v <= m; ++v) {
          co[rev[v] >> rvb] = sv;
        }
      }
    }
  } else {
    co = new u16(s);
    for (i2 = 0; i2 < s; ++i2) {
      if (cd[i2]) {
        co[i2] = rev[le[cd[i2] - 1]++] >> 15 - cd[i2];
      }
    }
  }
  return co;
});
var flt = new u8(288);
for (i = 0; i < 144; ++i)
  flt[i] = 8;
var i;
for (i = 144; i < 256; ++i)
  flt[i] = 9;
var i;
for (i = 256; i < 280; ++i)
  flt[i] = 7;
var i;
for (i = 280; i < 288; ++i)
  flt[i] = 8;
var i;
var fdt = new u8(32);
for (i = 0; i < 32; ++i)
  fdt[i] = 5;
var i;
var flm = /* @__PURE__ */ hMap(flt, 9, 0);
var flrm = /* @__PURE__ */ hMap(flt, 9, 1);
var fdm = /* @__PURE__ */ hMap(fdt, 5, 0);
var fdrm = /* @__PURE__ */ hMap(fdt, 5, 1);
var max = function(a) {
  var m = a[0];
  for (var i2 = 1; i2 < a.length; ++i2) {
    if (a[i2] > m)
      m = a[i2];
  }
  return m;
};
var bits = function(d, p, m) {
  var o = p / 8 | 0;
  return (d[o] | d[o + 1] << 8) >> (p & 7) & m;
};
var bits16 = function(d, p) {
  var o = p / 8 | 0;
  return (d[o] | d[o + 1] << 8 | d[o + 2] << 16) >> (p & 7);
};
var shft = function(p) {
  return (p + 7) / 8 | 0;
};
var slc = function(v, s, e) {
  if (s == null || s < 0)
    s = 0;
  if (e == null || e > v.length)
    e = v.length;
  return new u8(v.subarray(s, e));
};
var ec = [
  "unexpected EOF",
  "invalid block type",
  "invalid length/literal",
  "invalid distance",
  "stream finished",
  "no stream handler",
  ,
  "no callback",
  "invalid UTF-8 data",
  "extra field too long",
  "date not in range 1980-2099",
  "filename too long",
  "stream finishing",
  "invalid zip data"
  // determined by unknown compression method
];
var err = function(ind, msg, nt) {
  var e = new Error(msg || ec[ind]);
  e.code = ind;
  if (Error.captureStackTrace)
    Error.captureStackTrace(e, err);
  if (!nt)
    throw e;
  return e;
};
var inflt = function(dat, st, buf, dict) {
  var sl = dat.length, dl = dict ? dict.length : 0;
  if (!sl || st.f && !st.l)
    return buf || new u8(0);
  var noBuf = !buf;
  var resize = noBuf || st.i != 2;
  var noSt = st.i;
  if (noBuf)
    buf = new u8(sl * 3);
  var cbuf = function(l2) {
    var bl = buf.length;
    if (l2 > bl) {
      var nbuf = new u8(Math.max(bl * 2, l2));
      nbuf.set(buf);
      buf = nbuf;
    }
  };
  var final = st.f || 0, pos = st.p || 0, bt = st.b || 0, lm = st.l, dm = st.d, lbt = st.m, dbt = st.n;
  var tbts = sl * 8;
  do {
    if (!lm) {
      final = bits(dat, pos, 1);
      var type = bits(dat, pos + 1, 3);
      pos += 3;
      if (!type) {
        var s = shft(pos) + 4, l = dat[s - 4] | dat[s - 3] << 8, t = s + l;
        if (t > sl) {
          if (noSt)
            err(0);
          break;
        }
        if (resize)
          cbuf(bt + l);
        buf.set(dat.subarray(s, t), bt);
        st.b = bt += l, st.p = pos = t * 8, st.f = final;
        continue;
      } else if (type == 1)
        lm = flrm, dm = fdrm, lbt = 9, dbt = 5;
      else if (type == 2) {
        var hLit = bits(dat, pos, 31) + 257, hcLen = bits(dat, pos + 10, 15) + 4;
        var tl = hLit + bits(dat, pos + 5, 31) + 1;
        pos += 14;
        var ldt = new u8(tl);
        var clt = new u8(19);
        for (var i2 = 0; i2 < hcLen; ++i2) {
          clt[clim[i2]] = bits(dat, pos + i2 * 3, 7);
        }
        pos += hcLen * 3;
        var clb = max(clt), clbmsk = (1 << clb) - 1;
        var clm = hMap(clt, clb, 1);
        for (var i2 = 0; i2 < tl; ) {
          var r = clm[bits(dat, pos, clbmsk)];
          pos += r & 15;
          var s = r >> 4;
          if (s < 16) {
            ldt[i2++] = s;
          } else {
            var c = 0, n = 0;
            if (s == 16)
              n = 3 + bits(dat, pos, 3), pos += 2, c = ldt[i2 - 1];
            else if (s == 17)
              n = 3 + bits(dat, pos, 7), pos += 3;
            else if (s == 18)
              n = 11 + bits(dat, pos, 127), pos += 7;
            while (n--)
              ldt[i2++] = c;
          }
        }
        var lt = ldt.subarray(0, hLit), dt = ldt.subarray(hLit);
        lbt = max(lt);
        dbt = max(dt);
        lm = hMap(lt, lbt, 1);
        dm = hMap(dt, dbt, 1);
      } else
        err(1);
      if (pos > tbts) {
        if (noSt)
          err(0);
        break;
      }
    }
    if (resize)
      cbuf(bt + 131072);
    var lms = (1 << lbt) - 1, dms = (1 << dbt) - 1;
    var lpos = pos;
    for (; ; lpos = pos) {
      var c = lm[bits16(dat, pos) & lms], sym = c >> 4;
      pos += c & 15;
      if (pos > tbts) {
        if (noSt)
          err(0);
        break;
      }
      if (!c)
        err(2);
      if (sym < 256)
        buf[bt++] = sym;
      else if (sym == 256) {
        lpos = pos, lm = null;
        break;
      } else {
        var add = sym - 254;
        if (sym > 264) {
          var i2 = sym - 257, b = fleb[i2];
          add = bits(dat, pos, (1 << b) - 1) + fl[i2];
          pos += b;
        }
        var d = dm[bits16(dat, pos) & dms], dsym = d >> 4;
        if (!d)
          err(3);
        pos += d & 15;
        var dt = fd[dsym];
        if (dsym > 3) {
          var b = fdeb[dsym];
          dt += bits16(dat, pos) & (1 << b) - 1, pos += b;
        }
        if (pos > tbts) {
          if (noSt)
            err(0);
          break;
        }
        if (resize)
          cbuf(bt + 131072);
        var end = bt + add;
        if (bt < dt) {
          var shift = dl - dt, dend = Math.min(dt, end);
          if (shift + bt < 0)
            err(3);
          for (; bt < dend; ++bt)
            buf[bt] = dict[shift + bt];
        }
        for (; bt < end; ++bt)
          buf[bt] = buf[bt - dt];
      }
    }
    st.l = lm, st.p = lpos, st.b = bt, st.f = final;
    if (lm)
      final = 1, st.m = lbt, st.d = dm, st.n = dbt;
  } while (!final);
  return bt != buf.length && noBuf ? slc(buf, 0, bt) : buf.subarray(0, bt);
};
var wbits = function(d, p, v) {
  v <<= p & 7;
  var o = p / 8 | 0;
  d[o] |= v;
  d[o + 1] |= v >> 8;
};
var wbits16 = function(d, p, v) {
  v <<= p & 7;
  var o = p / 8 | 0;
  d[o] |= v;
  d[o + 1] |= v >> 8;
  d[o + 2] |= v >> 16;
};
var hTree = function(d, mb) {
  var t = [];
  for (var i2 = 0; i2 < d.length; ++i2) {
    if (d[i2])
      t.push({ s: i2, f: d[i2] });
  }
  var s = t.length;
  var t2 = t.slice();
  if (!s)
    return { t: et, l: 0 };
  if (s == 1) {
    var v = new u8(t[0].s + 1);
    v[t[0].s] = 1;
    return { t: v, l: 1 };
  }
  t.sort(function(a, b) {
    return a.f - b.f;
  });
  t.push({ s: -1, f: 25001 });
  var l = t[0], r = t[1], i0 = 0, i1 = 1, i22 = 2;
  t[0] = { s: -1, f: l.f + r.f, l, r };
  while (i1 != s - 1) {
    l = t[t[i0].f < t[i22].f ? i0++ : i22++];
    r = t[i0 != i1 && t[i0].f < t[i22].f ? i0++ : i22++];
    t[i1++] = { s: -1, f: l.f + r.f, l, r };
  }
  var maxSym = t2[0].s;
  for (var i2 = 1; i2 < s; ++i2) {
    if (t2[i2].s > maxSym)
      maxSym = t2[i2].s;
  }
  var tr = new u16(maxSym + 1);
  var mbt = ln(t[i1 - 1], tr, 0);
  if (mbt > mb) {
    var i2 = 0, dt = 0;
    var lft = mbt - mb, cst = 1 << lft;
    t2.sort(function(a, b) {
      return tr[b.s] - tr[a.s] || a.f - b.f;
    });
    for (; i2 < s; ++i2) {
      var i2_1 = t2[i2].s;
      if (tr[i2_1] > mb) {
        dt += cst - (1 << mbt - tr[i2_1]);
        tr[i2_1] = mb;
      } else
        break;
    }
    dt >>= lft;
    while (dt > 0) {
      var i2_2 = t2[i2].s;
      if (tr[i2_2] < mb)
        dt -= 1 << mb - tr[i2_2]++ - 1;
      else
        ++i2;
    }
    for (; i2 >= 0 && dt; --i2) {
      var i2_3 = t2[i2].s;
      if (tr[i2_3] == mb) {
        --tr[i2_3];
        ++dt;
      }
    }
    mbt = mb;
  }
  return { t: new u8(tr), l: mbt };
};
var ln = function(n, l, d) {
  return n.s == -1 ? Math.max(ln(n.l, l, d + 1), ln(n.r, l, d + 1)) : l[n.s] = d;
};
var lc = function(c) {
  var s = c.length;
  while (s && !c[--s])
    ;
  var cl = new u16(++s);
  var cli = 0, cln = c[0], cls = 1;
  var w = function(v) {
    cl[cli++] = v;
  };
  for (var i2 = 1; i2 <= s; ++i2) {
    if (c[i2] == cln && i2 != s)
      ++cls;
    else {
      if (!cln && cls > 2) {
        for (; cls > 138; cls -= 138)
          w(32754);
        if (cls > 2) {
          w(cls > 10 ? cls - 11 << 5 | 28690 : cls - 3 << 5 | 12305);
          cls = 0;
        }
      } else if (cls > 3) {
        w(cln), --cls;
        for (; cls > 6; cls -= 6)
          w(8304);
        if (cls > 2)
          w(cls - 3 << 5 | 8208), cls = 0;
      }
      while (cls--)
        w(cln);
      cls = 1;
      cln = c[i2];
    }
  }
  return { c: cl.subarray(0, cli), n: s };
};
var clen = function(cf, cl) {
  var l = 0;
  for (var i2 = 0; i2 < cl.length; ++i2)
    l += cf[i2] * cl[i2];
  return l;
};
var wfblk = function(out, pos, dat) {
  var s = dat.length;
  var o = shft(pos + 2);
  out[o] = s & 255;
  out[o + 1] = s >> 8;
  out[o + 2] = out[o] ^ 255;
  out[o + 3] = out[o + 1] ^ 255;
  for (var i2 = 0; i2 < s; ++i2)
    out[o + i2 + 4] = dat[i2];
  return (o + 4 + s) * 8;
};
var wblk = function(dat, out, final, syms, lf, df, eb, li, bs, bl, p) {
  wbits(out, p++, final);
  ++lf[256];
  var _a2 = hTree(lf, 15), dlt = _a2.t, mlb = _a2.l;
  var _b2 = hTree(df, 15), ddt = _b2.t, mdb = _b2.l;
  var _c = lc(dlt), lclt = _c.c, nlc = _c.n;
  var _d = lc(ddt), lcdt = _d.c, ndc = _d.n;
  var lcfreq = new u16(19);
  for (var i2 = 0; i2 < lclt.length; ++i2)
    ++lcfreq[lclt[i2] & 31];
  for (var i2 = 0; i2 < lcdt.length; ++i2)
    ++lcfreq[lcdt[i2] & 31];
  var _e = hTree(lcfreq, 7), lct = _e.t, mlcb = _e.l;
  var nlcc = 19;
  for (; nlcc > 4 && !lct[clim[nlcc - 1]]; --nlcc)
    ;
  var flen = bl + 5 << 3;
  var ftlen = clen(lf, flt) + clen(df, fdt) + eb;
  var dtlen = clen(lf, dlt) + clen(df, ddt) + eb + 14 + 3 * nlcc + clen(lcfreq, lct) + 2 * lcfreq[16] + 3 * lcfreq[17] + 7 * lcfreq[18];
  if (bs >= 0 && flen <= ftlen && flen <= dtlen)
    return wfblk(out, p, dat.subarray(bs, bs + bl));
  var lm, ll, dm, dl;
  wbits(out, p, 1 + (dtlen < ftlen)), p += 2;
  if (dtlen < ftlen) {
    lm = hMap(dlt, mlb, 0), ll = dlt, dm = hMap(ddt, mdb, 0), dl = ddt;
    var llm = hMap(lct, mlcb, 0);
    wbits(out, p, nlc - 257);
    wbits(out, p + 5, ndc - 1);
    wbits(out, p + 10, nlcc - 4);
    p += 14;
    for (var i2 = 0; i2 < nlcc; ++i2)
      wbits(out, p + 3 * i2, lct[clim[i2]]);
    p += 3 * nlcc;
    var lcts = [lclt, lcdt];
    for (var it = 0; it < 2; ++it) {
      var clct = lcts[it];
      for (var i2 = 0; i2 < clct.length; ++i2) {
        var len = clct[i2] & 31;
        wbits(out, p, llm[len]), p += lct[len];
        if (len > 15)
          wbits(out, p, clct[i2] >> 5 & 127), p += clct[i2] >> 12;
      }
    }
  } else {
    lm = flm, ll = flt, dm = fdm, dl = fdt;
  }
  for (var i2 = 0; i2 < li; ++i2) {
    var sym = syms[i2];
    if (sym > 255) {
      var len = sym >> 18 & 31;
      wbits16(out, p, lm[len + 257]), p += ll[len + 257];
      if (len > 7)
        wbits(out, p, sym >> 23 & 31), p += fleb[len];
      var dst = sym & 31;
      wbits16(out, p, dm[dst]), p += dl[dst];
      if (dst > 3)
        wbits16(out, p, sym >> 5 & 8191), p += fdeb[dst];
    } else {
      wbits16(out, p, lm[sym]), p += ll[sym];
    }
  }
  wbits16(out, p, lm[256]);
  return p + ll[256];
};
var deo = /* @__PURE__ */ new i32([65540, 131080, 131088, 131104, 262176, 1048704, 1048832, 2114560, 2117632]);
var et = /* @__PURE__ */ new u8(0);
var dflt = function(dat, lvl, plvl, pre, post, st) {
  var s = st.z || dat.length;
  var o = new u8(pre + s + 5 * (1 + Math.ceil(s / 7e3)) + post);
  var w = o.subarray(pre, o.length - post);
  var lst = st.l;
  var pos = (st.r || 0) & 7;
  if (lvl) {
    if (pos)
      w[0] = st.r >> 3;
    var opt = deo[lvl - 1];
    var n = opt >> 13, c = opt & 8191;
    var msk_1 = (1 << plvl) - 1;
    var prev = st.p || new u16(32768), head = st.h || new u16(msk_1 + 1);
    var bs1_1 = Math.ceil(plvl / 3), bs2_1 = 2 * bs1_1;
    var hsh = function(i3) {
      return (dat[i3] ^ dat[i3 + 1] << bs1_1 ^ dat[i3 + 2] << bs2_1) & msk_1;
    };
    var syms = new i32(25e3);
    var lf = new u16(288), df = new u16(32);
    var lc_1 = 0, eb = 0, i2 = st.i || 0, li = 0, wi = st.w || 0, bs = 0;
    for (; i2 + 2 < s; ++i2) {
      var hv = hsh(i2);
      var imod = i2 & 32767, pimod = head[hv];
      prev[imod] = pimod;
      head[hv] = imod;
      if (wi <= i2) {
        var rem = s - i2;
        if ((lc_1 > 7e3 || li > 24576) && (rem > 423 || !lst)) {
          pos = wblk(dat, w, 0, syms, lf, df, eb, li, bs, i2 - bs, pos);
          li = lc_1 = eb = 0, bs = i2;
          for (var j = 0; j < 286; ++j)
            lf[j] = 0;
          for (var j = 0; j < 30; ++j)
            df[j] = 0;
        }
        var l = 2, d = 0, ch_1 = c, dif = imod - pimod & 32767;
        if (rem > 2 && hv == hsh(i2 - dif)) {
          var maxn = Math.min(n, rem) - 1;
          var maxd = Math.min(32767, i2);
          var ml = Math.min(258, rem);
          while (dif <= maxd && --ch_1 && imod != pimod) {
            if (dat[i2 + l] == dat[i2 + l - dif]) {
              var nl = 0;
              for (; nl < ml && dat[i2 + nl] == dat[i2 + nl - dif]; ++nl)
                ;
              if (nl > l) {
                l = nl, d = dif;
                if (nl > maxn)
                  break;
                var mmd = Math.min(dif, nl - 2);
                var md = 0;
                for (var j = 0; j < mmd; ++j) {
                  var ti = i2 - dif + j & 32767;
                  var pti = prev[ti];
                  var cd = ti - pti & 32767;
                  if (cd > md)
                    md = cd, pimod = ti;
                }
              }
            }
            imod = pimod, pimod = prev[imod];
            dif += imod - pimod & 32767;
          }
        }
        if (d) {
          syms[li++] = 268435456 | revfl[l] << 18 | revfd[d];
          var lin = revfl[l] & 31, din = revfd[d] & 31;
          eb += fleb[lin] + fdeb[din];
          ++lf[257 + lin];
          ++df[din];
          wi = i2 + l;
          ++lc_1;
        } else {
          syms[li++] = dat[i2];
          ++lf[dat[i2]];
        }
      }
    }
    for (i2 = Math.max(i2, wi); i2 < s; ++i2) {
      syms[li++] = dat[i2];
      ++lf[dat[i2]];
    }
    pos = wblk(dat, w, lst, syms, lf, df, eb, li, bs, i2 - bs, pos);
    if (!lst) {
      st.r = pos & 7 | w[pos / 8 | 0] << 3;
      pos -= 7;
      st.h = head, st.p = prev, st.i = i2, st.w = wi;
    }
  } else {
    for (var i2 = st.w || 0; i2 < s + lst; i2 += 65535) {
      var e = i2 + 65535;
      if (e >= s) {
        w[pos / 8 | 0] = lst;
        e = s;
      }
      pos = wfblk(w, pos + 1, dat.subarray(i2, e));
    }
    st.i = s;
  }
  return slc(o, 0, pre + shft(pos) + post);
};
var crct = /* @__PURE__ */ (function() {
  var t = new Int32Array(256);
  for (var i2 = 0; i2 < 256; ++i2) {
    var c = i2, k = 9;
    while (--k)
      c = (c & 1 && -306674912) ^ c >>> 1;
    t[i2] = c;
  }
  return t;
})();
var crc = function() {
  var c = -1;
  return {
    p: function(d) {
      var cr = c;
      for (var i2 = 0; i2 < d.length; ++i2)
        cr = crct[cr & 255 ^ d[i2]] ^ cr >>> 8;
      c = cr;
    },
    d: function() {
      return ~c;
    }
  };
};
var dopt = function(dat, opt, pre, post, st) {
  if (!st) {
    st = { l: 1 };
    if (opt.dictionary) {
      var dict = opt.dictionary.subarray(-32768);
      var newDat = new u8(dict.length + dat.length);
      newDat.set(dict);
      newDat.set(dat, dict.length);
      dat = newDat;
      st.w = dict.length;
    }
  }
  return dflt(dat, opt.level == null ? 6 : opt.level, opt.mem == null ? st.l ? Math.ceil(Math.max(8, Math.min(13, Math.log(dat.length))) * 1.5) : 20 : 12 + opt.mem, pre, post, st);
};
var mrg = function(a, b) {
  var o = {};
  for (var k in a)
    o[k] = a[k];
  for (var k in b)
    o[k] = b[k];
  return o;
};
var b2 = function(d, b) {
  return d[b] | d[b + 1] << 8;
};
var b4 = function(d, b) {
  return (d[b] | d[b + 1] << 8 | d[b + 2] << 16 | d[b + 3] << 24) >>> 0;
};
var b8 = function(d, b) {
  return b4(d, b) + b4(d, b + 4) * 4294967296;
};
var wbytes = function(d, b, v) {
  for (; v; ++b)
    d[b] = v, v >>>= 8;
};
function deflateSync(data, opts) {
  return dopt(data, opts || {}, 0, 0);
}
function inflateSync(data, opts) {
  return inflt(data, { i: 2 }, opts && opts.out, opts && opts.dictionary);
}
var fltn = function(d, p, t, o) {
  for (var k in d) {
    var val = d[k], n = p + k, op = o;
    if (Array.isArray(val))
      op = mrg(o, val[1]), val = val[0];
    if (val instanceof u8)
      t[n] = [val, op];
    else {
      t[n += "/"] = [new u8(0), op];
      fltn(val, n, t, o);
    }
  }
};
var te = typeof TextEncoder != "undefined" && /* @__PURE__ */ new TextEncoder();
var td = typeof TextDecoder != "undefined" && /* @__PURE__ */ new TextDecoder();
var tds = 0;
try {
  td.decode(et, { stream: true });
  tds = 1;
} catch (e) {
}
var dutf8 = function(d) {
  for (var r = "", i2 = 0; ; ) {
    var c = d[i2++];
    var eb = (c > 127) + (c > 223) + (c > 239);
    if (i2 + eb > d.length)
      return { s: r, r: slc(d, i2 - 1) };
    if (!eb)
      r += String.fromCharCode(c);
    else if (eb == 3) {
      c = ((c & 15) << 18 | (d[i2++] & 63) << 12 | (d[i2++] & 63) << 6 | d[i2++] & 63) - 65536, r += String.fromCharCode(55296 | c >> 10, 56320 | c & 1023);
    } else if (eb & 1)
      r += String.fromCharCode((c & 31) << 6 | d[i2++] & 63);
    else
      r += String.fromCharCode((c & 15) << 12 | (d[i2++] & 63) << 6 | d[i2++] & 63);
  }
};
function strToU8(str, latin1) {
  if (latin1) {
    var ar_1 = new u8(str.length);
    for (var i2 = 0; i2 < str.length; ++i2)
      ar_1[i2] = str.charCodeAt(i2);
    return ar_1;
  }
  if (te)
    return te.encode(str);
  var l = str.length;
  var ar = new u8(str.length + (str.length >> 1));
  var ai = 0;
  var w = function(v) {
    ar[ai++] = v;
  };
  for (var i2 = 0; i2 < l; ++i2) {
    if (ai + 5 > ar.length) {
      var n = new u8(ai + 8 + (l - i2 << 1));
      n.set(ar);
      ar = n;
    }
    var c = str.charCodeAt(i2);
    if (c < 128 || latin1)
      w(c);
    else if (c < 2048)
      w(192 | c >> 6), w(128 | c & 63);
    else if (c > 55295 && c < 57344)
      c = 65536 + (c & 1023 << 10) | str.charCodeAt(++i2) & 1023, w(240 | c >> 18), w(128 | c >> 12 & 63), w(128 | c >> 6 & 63), w(128 | c & 63);
    else
      w(224 | c >> 12), w(128 | c >> 6 & 63), w(128 | c & 63);
  }
  return slc(ar, 0, ai);
}
function strFromU8(dat, latin1) {
  if (latin1) {
    var r = "";
    for (var i2 = 0; i2 < dat.length; i2 += 16384)
      r += String.fromCharCode.apply(null, dat.subarray(i2, i2 + 16384));
    return r;
  } else if (td) {
    return td.decode(dat);
  } else {
    var _a2 = dutf8(dat), s = _a2.s, r = _a2.r;
    if (r.length)
      err(8);
    return s;
  }
}
var slzh = function(d, b) {
  return b + 30 + b2(d, b + 26) + b2(d, b + 28);
};
var zh = function(d, b, z) {
  var fnl = b2(d, b + 28), fn = strFromU8(d.subarray(b + 46, b + 46 + fnl), !(b2(d, b + 8) & 2048)), es = b + 46 + fnl, bs = b4(d, b + 20);
  var _a2 = z && bs == 4294967295 ? z64e(d, es) : [bs, b4(d, b + 24), b4(d, b + 42)], sc = _a2[0], su = _a2[1], off = _a2[2];
  return [b2(d, b + 10), sc, su, fn, es + b2(d, b + 30) + b2(d, b + 32), off];
};
var z64e = function(d, b) {
  for (; b2(d, b) != 1; b += 4 + b2(d, b + 2))
    ;
  return [b8(d, b + 12), b8(d, b + 4), b8(d, b + 20)];
};
var exfl = function(ex) {
  var le = 0;
  if (ex) {
    for (var k in ex) {
      var l = ex[k].length;
      if (l > 65535)
        err(9);
      le += l + 4;
    }
  }
  return le;
};
var wzh = function(d, b, f, fn, u, c, ce, co) {
  var fl2 = fn.length, ex = f.extra, col = co && co.length;
  var exl = exfl(ex);
  wbytes(d, b, ce != null ? 33639248 : 67324752), b += 4;
  if (ce != null)
    d[b++] = 20, d[b++] = f.os;
  d[b] = 20, b += 2;
  d[b++] = f.flag << 1 | (c < 0 && 8), d[b++] = u && 8;
  d[b++] = f.compression & 255, d[b++] = f.compression >> 8;
  var dt = new Date(f.mtime == null ? Date.now() : f.mtime), y = dt.getFullYear() - 1980;
  if (y < 0 || y > 119)
    err(10);
  wbytes(d, b, y << 25 | dt.getMonth() + 1 << 21 | dt.getDate() << 16 | dt.getHours() << 11 | dt.getMinutes() << 5 | dt.getSeconds() >> 1), b += 4;
  if (c != -1) {
    wbytes(d, b, f.crc);
    wbytes(d, b + 4, c < 0 ? -c - 2 : c);
    wbytes(d, b + 8, f.size);
  }
  wbytes(d, b + 12, fl2);
  wbytes(d, b + 14, exl), b += 16;
  if (ce != null) {
    wbytes(d, b, col);
    wbytes(d, b + 6, f.attrs);
    wbytes(d, b + 10, ce), b += 14;
  }
  d.set(fn, b);
  b += fl2;
  if (exl) {
    for (var k in ex) {
      var exf = ex[k], l = exf.length;
      wbytes(d, b, +k);
      wbytes(d, b + 2, l);
      d.set(exf, b + 4), b += 4 + l;
    }
  }
  if (col)
    d.set(co, b), b += col;
  return b;
};
var wzf = function(o, b, c, d, e) {
  wbytes(o, b, 101010256);
  wbytes(o, b + 8, c);
  wbytes(o, b + 10, c);
  wbytes(o, b + 12, d);
  wbytes(o, b + 16, e);
};
function zipSync(data, opts) {
  if (!opts)
    opts = {};
  var r = {};
  var files = [];
  fltn(data, "", r, opts);
  var o = 0;
  var tot = 0;
  for (var fn in r) {
    var _a2 = r[fn], file = _a2[0], p = _a2[1];
    var compression = p.level == 0 ? 0 : 8;
    var f = strToU8(fn), s = f.length;
    var com = p.comment, m = com && strToU8(com), ms = m && m.length;
    var exl = exfl(p.extra);
    if (s > 65535)
      err(11);
    var d = compression ? deflateSync(file, p) : file, l = d.length;
    var c = crc();
    c.p(file);
    files.push(mrg(p, {
      size: file.length,
      crc: c.d(),
      c: d,
      f,
      m,
      u: s != fn.length || m && com.length != ms,
      o,
      compression
    }));
    o += 30 + s + exl + l;
    tot += 76 + 2 * (s + exl) + (ms || 0) + l;
  }
  var out = new u8(tot + 22), oe = o, cdl = tot - o;
  for (var i2 = 0; i2 < files.length; ++i2) {
    var f = files[i2];
    wzh(out, f.o, f, f.f, f.u, f.c.length);
    var badd = 30 + f.f.length + exfl(f.extra);
    out.set(f.c, f.o + badd);
    wzh(out, o, f, f.f, f.u, f.c.length, f.o, f.m), o += 16 + badd + (f.m ? f.m.length : 0);
  }
  wzf(out, o, files.length, cdl, oe);
  return out;
}
function unzipSync(data, opts) {
  var files = {};
  var e = data.length - 22;
  for (; b4(data, e) != 101010256; --e) {
    if (!e || data.length - e > 65558)
      err(13);
  }
  ;
  var c = b2(data, e + 8);
  if (!c)
    return {};
  var o = b4(data, e + 16);
  var z = o == 4294967295 || c == 65535;
  if (z) {
    var ze = b4(data, e - 12);
    z = b4(data, ze) == 101075792;
    if (z) {
      c = b4(data, ze + 32);
      o = b4(data, ze + 48);
    }
  }
  var fltr = opts && opts.filter;
  for (var i2 = 0; i2 < c; ++i2) {
    var _a2 = zh(data, o, z), c_2 = _a2[0], sc = _a2[1], su = _a2[2], fn = _a2[3], no = _a2[4], off = _a2[5], b = slzh(data, off);
    o = no;
    if (!fltr || fltr({
      name: fn,
      size: sc,
      originalSize: su,
      compression: c_2
    })) {
      if (!c_2)
        files[fn] = slc(data, b, b + sc);
      else if (c_2 == 8)
        files[fn] = inflateSync(data.subarray(b, b + sc), { out: new u8(su) });
      else
        err(14, "unknown compression type " + c_2);
    }
  }
  return files;
}

// app/lib/threemf.js
function parseXf(s) {
  const a = (s || "").trim().split(/\s+/).map(Number);
  if (a.length < 12 || a.some((v) => !isFinite(v))) return { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] };
  return { m: a.slice(0, 9), t: a.slice(9, 12) };
}
function applyXf(x2, p) {
  const m = x2.m, t = x2.t;
  return [
    p[0] * m[0] + p[1] * m[3] + p[2] * m[6] + t[0],
    p[0] * m[1] + p[1] * m[4] + p[2] * m[7] + t[1],
    p[0] * m[2] + p[1] * m[5] + p[2] * m[8] + t[2]
  ];
}
function detXf(x2) {
  const m = x2.m;
  return m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
}
function invXf(x2) {
  const m = x2.m, d = detXf(x2);
  if (Math.abs(d) < 1e-12) return null;
  const i2 = [
    (m[4] * m[8] - m[5] * m[7]) / d,
    (m[2] * m[7] - m[1] * m[8]) / d,
    (m[1] * m[5] - m[2] * m[4]) / d,
    (m[5] * m[6] - m[3] * m[8]) / d,
    (m[0] * m[8] - m[2] * m[6]) / d,
    (m[2] * m[3] - m[0] * m[5]) / d,
    (m[3] * m[7] - m[4] * m[6]) / d,
    (m[1] * m[6] - m[0] * m[7]) / d,
    (m[0] * m[4] - m[1] * m[3]) / d
  ];
  const t = x2.t;
  const nt = [
    -(t[0] * i2[0] + t[1] * i2[3] + t[2] * i2[6]),
    -(t[0] * i2[1] + t[1] * i2[4] + t[2] * i2[7]),
    -(t[0] * i2[2] + t[1] * i2[5] + t[2] * i2[8])
  ];
  return { m: i2, t: nt };
}
function readMesh(xml, objectId) {
  const re = new RegExp('<object[^>]*\\sid="' + objectId + '"[\\s\\S]*?</object>', "");
  const m = re.exec(xml);
  if (!m) return null;
  const block = m[0];
  const verts = [];
  for (const v of block.matchAll(/<vertex\s+x="([^"]*)"\s+y="([^"]*)"\s+z="([^"]*)"/g))
    verts.push(+v[1], +v[2], +v[3]);
  const tris = [];
  for (const t of block.matchAll(/<triangle\s+v1="(\d+)"\s+v2="(\d+)"\s+v3="(\d+)"/g))
    tris.push(+t[1], +t[2], +t[3]);
  return { verts, tris };
}
function topOutlines(verts, tris, topZ, eps = 1e-3) {
  const onTop = (i2) => Math.abs(verts[3 * i2 + 2] - topZ) < eps;
  const edges = /* @__PURE__ */ new Map();
  for (let i2 = 0; i2 < tris.length; i2 += 3) {
    const t = [tris[i2], tris[i2 + 1], tris[i2 + 2]];
    if (!t.every(onTop)) continue;
    for (let k = 0; k < 3; k++) {
      const a = t[k], b = t[(k + 1) % 3];
      const key = a < b ? a + ":" + b : b + ":" + a;
      const e = edges.get(key);
      if (e) e.n++;
      else edges.set(key, { a, b, n: 1 });
    }
  }
  const bnd = [...edges.values()].filter((e) => e.n === 1);
  if (!bnd.length) return [];
  const next = /* @__PURE__ */ new Map();
  for (const e of bnd) {
    let l = next.get(e.a);
    if (!l) next.set(e.a, l = []);
    l.push(e.b);
  }
  const unused = new Set(bnd.map((e) => e.a + ":" + e.b));
  const loops = [];
  for (const start of bnd) {
    if (!unused.has(start.a + ":" + start.b)) continue;
    const loop = [];
    let cur = start.a;
    for (let guard = 0; guard <= bnd.length; guard++) {
      loop.push([verts[3 * cur], verts[3 * cur + 1]]);
      const outs = next.get(cur) || [];
      let nx = null;
      for (const o of outs) {
        const k = cur + ":" + o;
        if (unused.has(k)) {
          unused.delete(k);
          nx = o;
          break;
        }
      }
      if (nx === null || nx === start.a) break;
      cur = nx;
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}
function analyze(files) {
  const settings = strFromU8(files["Metadata/model_settings.config"]);
  const main = strFromU8(files["3D/3dmodel.model"]);
  const objComponents = {};
  for (const om of main.matchAll(/<object[^>]*\sid="(\d+)"[\s\S]*?<\/object>/g)) {
    const id = /\sid="(\d+)"/.exec(om[0])[1];
    const comps = [];
    for (const c of om[0].matchAll(/<component\b[^>]*>/g)) {
      const path = (/p:path="([^"]*)"/.exec(c[0]) || [, ""])[1].replace(/^\//, "");
      const oid = (/objectid="(\d+)"/.exec(c[0]) || [, ""])[1];
      const xf = parseXf((/transform="([^"]*)"/.exec(c[0]) || [, ""])[1]);
      comps.push({ path, objectid: oid, xf, raw: c[0] });
    }
    if (comps.length) objComponents[id] = comps;
  }
  const buildXf = {};
  for (const it of main.matchAll(/<item\b[^>]*>/g)) {
    const oid = (/objectid="(\d+)"/.exec(it[0]) || [, ""])[1];
    buildXf[oid] = parseXf((/transform="([^"]*)"/.exec(it[0]) || [, ""])[1]);
  }
  const raw = [];
  for (const om of settings.matchAll(/<object id="(\d+)">([\s\S]*?)<\/object>/g)) {
    const objId = om[1], body = om[2];
    const parts = [...body.matchAll(/<part id="(\d+)" subtype="(\w+)">([\s\S]*?)<\/part>/g)].map((p) => ({ id: p[1], subtype: p[2], name: (/<metadata key="name" value="([^"]*)"/.exec(p[3]) || [, ""])[1] }));
    const mods = parts.filter((p) => p.subtype === "modifier_part" && !/^Matter code/.test(p.name));
    const base = parts.find((p) => p.subtype === "normal_part");
    if (!mods.length || !base) continue;
    const comps = objComponents[objId] || [];
    const baseComp = comps.find((c) => c.objectid === base.id);
    if (!baseComp) continue;
    const bm = readMesh(strFromU8(files[baseComp.path]), base.id);
    if (!bm) continue;
    const bv = [];
    for (let i2 = 0; i2 < bm.verts.length; i2 += 3) {
      const p = applyXf(baseComp.xf, [bm.verts[i2], bm.verts[i2 + 1], bm.verts[i2 + 2]]);
      bv.push(p[0], p[1], p[2]);
    }
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i2 = 0; i2 < bv.length; i2 += 3) {
      x0 = Math.min(x0, bv[i2]);
      x1 = Math.max(x1, bv[i2]);
      y0 = Math.min(y0, bv[i2 + 1]);
      y1 = Math.max(y1, bv[i2 + 1]);
      z0 = Math.min(z0, bv[i2 + 2]);
      z1 = Math.max(z1, bv[i2 + 2]);
    }
    const topZ = z1, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const zones = [];
    for (const mod of mods) {
      const modComp = comps.find((c) => c.objectid === mod.id);
      if (!modComp) continue;
      const mm = readMesh(strFromU8(files[modComp.path]), mod.id);
      let objCY = cy;
      if (mm && mm.verts.length) {
        let a = Infinity, b = -Infinity;
        for (let i2 = 0; i2 < mm.verts.length; i2 += 3) {
          const p = applyXf(modComp.xf, [mm.verts[i2], mm.verts[i2 + 1], mm.verts[i2 + 2]]);
          a = Math.min(a, p[1]);
          b = Math.max(b, p[1]);
        }
        objCY = (a + b) / 2;
      }
      zones.push({ modPartId: mod.id, subPath: modComp.path, modXf: modComp.xf, objCY });
    }
    if (!zones.length) continue;
    const downSign = zones.length === 1 ? zones[0].objCY - cy >= 0 ? 1 : -1 : 1;
    const outlines = topOutlines(bv, bm.tris, topZ);
    const pts = outlines.flat();
    const span = (sel) => {
      let a = Infinity, b = -Infinity;
      for (const p of pts) if (sel(p[0])) {
        a = Math.min(a, p[1]);
        b = Math.max(b, p[1]);
      }
      return b - a;
    };
    const outerSign = span((x2) => Math.abs(x2 - x1) < 0.05) < span((x2) => Math.abs(x2 - x0) < 0.05) ? 1 : -1;
    const hand = Math.sign(detXf(buildXf[objId] || { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] }) * detXf(baseComp.xf)) || 1;
    raw.push({
      objId,
      basePartId: base.id,
      basePath: baseComp.path,
      topZ,
      cx,
      cy,
      width: x1 - x0,
      height: y1 - y0,
      outerSign,
      downSign,
      hand,
      outlines,
      zones
    });
  }
  if (!raw.length) return [];
  const mirrored = raw.length < 2 || raw.some((b) => b.hand !== raw[0].hand);
  raw.forEach((b, i2) => {
    b.isLeft = mirrored ? b.hand * b.outerSign * b.downSign > 0 : i2 === 0;
    b.flipY = !mirrored && !b.isLeft;
  });
  raw.sort((a, b) => a.isLeft === b.isLeft ? 0 : a.isLeft ? -1 : 1);
  for (const b of raw) {
    b.sx = (b.isLeft ? -1 : 1) * b.outerSign;
    b.sy = (b.flipY ? 1 : -1) * b.downSign;
    b.outlines = b.outlines.map((loop) => loop.map(([x2, y]) => [b.sx * (x2 - b.cx), b.sy * (y - b.cy)]));
    const n = b.zones.length, bandH = b.height / n;
    b.zones.forEach((z) => {
      z.wallCY = b.sy * (z.objCY - b.cy);
    });
    b.zones.sort((p, q) => q.wallCY - p.wallCY);
    b.zones.forEach((z, i2) => {
      z.index = i2;
      z.bandH = bandH;
      z.bandCY = b.height / 2 - (i2 + 0.5) * bandH;
      z.button = b;
    });
  }
  return raw;
}
function wallToObject(btn) {
  return (wx, wy) => [btn.sx * wx + btn.cx, btn.sy * wy + btn.cy];
}
function findBases(files) {
  const settings = strFromU8(files["Metadata/model_settings.config"]);
  const main = strFromU8(files["3D/3dmodel.model"]);
  const out = [];
  for (const om of settings.matchAll(/<object id="(\d+)">([\s\S]*?)<\/object>/g)) {
    const objId = om[1], body = om[2];
    if (/subtype="modifier_part"/.test(body)) continue;
    const part = /<part id="(\d+)" subtype="normal_part">([\s\S]*?)<\/part>/.exec(body);
    if (!part) continue;
    const nameM = /<metadata key="name" value="([^"]*)"/.exec(part[2]) || /<metadata key="name" value="([^"]*)"/.exec(body);
    const name = nameM ? nameM[1] : "";
    if (!/base/i.test(name)) continue;
    const objBlk = new RegExp('<object[^>]*\\sid="' + objId + '"[^>]*>[\\s\\S]*?</object>').exec(main);
    if (!objBlk) continue;
    const comp = [...objBlk[0].matchAll(/<component\b[^>]*>/g)].map((c) => ({
      raw: c[0],
      oid: (/objectid="(\d+)"/.exec(c[0]) || [, ""])[1],
      path: (/p:path="([^"]*)"/.exec(c[0]) || [, ""])[1].replace(/^\//, ""),
      xf: parseXf((/transform="([^"]*)"/.exec(c[0]) || [, ""])[1])
    })).find((c) => c.oid === part[1]);
    if (!comp) continue;
    const mesh = readMesh(strFromU8(files[comp.path]), part[1]);
    if (!mesh) continue;
    const verts = new Float64Array(mesh.verts.length);
    for (let i2 = 0; i2 < mesh.verts.length; i2 += 3) {
      const p = applyXf(comp.xf, [mesh.verts[i2], mesh.verts[i2 + 1], mesh.verts[i2 + 2]]);
      verts[i2] = p[0];
      verts[i2 + 1] = p[1];
      verts[i2 + 2] = p[2];
    }
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i2 = 0; i2 < verts.length; i2 += 3) {
      x0 = Math.min(x0, verts[i2]);
      x1 = Math.max(x1, verts[i2]);
      y0 = Math.min(y0, verts[i2 + 1]);
      y1 = Math.max(y1, verts[i2 + 1]);
      z0 = Math.min(z0, verts[i2 + 2]);
      z1 = Math.max(z1, verts[i2 + 2]);
    }
    out.push({
      objId,
      partId: part[1],
      subPath: comp.path,
      name,
      verts,
      tris: mesh.tris,
      x0,
      x1,
      y0,
      y1,
      z0,
      z1
    });
  }
  return out;
}
function buildHeightMap(base, cell = 0.5, side = "front") {
  const wantTop = side !== "back";
  const x0 = base.x0, y0 = base.y0;
  const nx = Math.max(1, Math.ceil((base.x1 - x0) / cell));
  const ny = Math.max(1, Math.ceil((base.y1 - y0) / cell));
  const z = new Float32Array(nx * ny).fill(NaN);
  const V = base.verts, T = base.tris;
  for (let i2 = 0; i2 < T.length; i2 += 3) {
    const a = T[i2] * 3, b = T[i2 + 1] * 3, c = T[i2 + 2] * 3;
    const ax = V[a], ay = V[a + 1], az = V[a + 2];
    const bx = V[b], by = V[b + 1], bz = V[b + 2];
    const cx = V[c], cy = V[c + 1], cz = V[c + 2];
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(d) < 1e-9) continue;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / cell));
    const i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) - x0) / cell));
    const j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - y0) / cell));
    const j1 = Math.min(ny - 1, Math.ceil((Math.max(ay, by, cy) - y0) / cell));
    for (let j = j0; j <= j1; j++) {
      const py = y0 + (j + 0.5) * cell;
      for (let ii = i0; ii <= i1; ii++) {
        const px = x0 + (ii + 0.5) * cell;
        const u = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d;
        if (u < -1e-6) continue;
        const v = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d;
        if (v < -1e-6) continue;
        const w = 1 - u - v;
        if (w < -1e-6) continue;
        const zz = u * az + v * bz + w * cz;
        const k = j * nx + ii;
        if (wantTop ? !(z[k] >= zz) : !(z[k] <= zz)) z[k] = zz;
      }
    }
  }
  return { nx, ny, cell, x0, y0, z };
}
function areaUnder(hm, cx, cy, w, h) {
  const i0 = Math.max(0, Math.floor((cx - w / 2 - hm.x0) / hm.cell));
  const i1 = Math.min(hm.nx - 1, Math.ceil((cx + w / 2 - hm.x0) / hm.cell));
  const j0 = Math.max(0, Math.floor((cy - h / 2 - hm.y0) / hm.cell));
  const j1 = Math.min(hm.ny - 1, Math.ceil((cy + h / 2 - hm.y0) / hm.cell));
  const bucket = /* @__PURE__ */ new Map();
  let total = 0;
  for (let j = j0; j <= j1; j++) for (let i2 = i0; i2 <= i1; i2++) {
    total++;
    const v = hm.z[j * hm.nx + i2];
    if (Number.isNaN(v)) continue;
    const key = Math.round(v * 20) / 20;
    bucket.set(key, (bucket.get(key) || 0) + 1);
  }
  if (!total) return { z: null, cover: 0 };
  let bestK = null, bestN = 0;
  for (const [k, n] of bucket) if (n > bestN) {
    bestN = n;
    bestK = k;
  }
  return { z: bestK, cover: total ? bestN / total : 0 };
}
function findSpot(hm, w, h, side = "front", yLo = -Infinity, yHi = Infinity) {
  const step = Math.max(1, hm.cell * 2);
  let best = null;
  const cy0 = Math.max(hm.y0 + h / 2 + 2, yLo + h / 2);
  const cy1 = Math.min(hm.y0 + hm.ny * hm.cell - h / 2 - 2, yHi - h / 2);
  for (let cy = cy0; cy <= cy1; cy += step) {
    for (let cx = hm.x0 + w / 2 + 2; cx <= hm.x0 + hm.nx * hm.cell - w / 2 - 2; cx += step) {
      const a = areaUnder(hm, cx, cy, w + 1.2, h + 1.2);
      if (a.cover < 0.995 || a.z === null) continue;
      const score = (side === "back" ? -a.z : a.z) * 10 - Math.abs(cx) * 0.05 - Math.abs(cy) * 0.02;
      if (!best || score > best.score) best = { x: cx, y: cy, z: a.z, score };
    }
  }
  return best;
}
var SETTINGS = "Metadata/project_settings.config";
var NOT_PER_FILAMENT = /^(machine_|extruder_|start_end_points$|default_filament_profile$)/;
function readFilaments(files) {
  try {
    const cfg = JSON.parse(strFromU8(files[SETTINGS]));
    const c = cfg.filament_colour;
    if (Array.isArray(c) && c.length) return c.map((v) => /^#[0-9a-f]{6}$/i.test(v) ? v : "#cccccc");
  } catch (e) {
  }
  return ["#ffffff", "#a4aaac"];
}
function writeFilaments(files, colors) {
  let cfg;
  try {
    cfg = JSON.parse(strFromU8(files[SETTINGS]));
  } catch (e) {
    return;
  }
  const old = Array.isArray(cfg.filament_colour) ? cfg.filament_colour.length : 0;
  if (!old) return;
  const n = Math.max(old, colors.length);
  if (n > old) {
    for (const k of Object.keys(cfg)) {
      const v = cfg[k];
      if (!Array.isArray(v) || v.length !== old || NOT_PER_FILAMENT.test(k)) continue;
      while (cfg[k].length < n) cfg[k].push(v[old - 1]);
    }
    const fm = cfg.flush_volumes_matrix;
    if (Array.isArray(fm) && fm.length === old * old) {
      const out = [];
      for (let i2 = 0; i2 < n; i2++) for (let j = 0; j < n; j++)
        out.push(i2 === j ? "0" : i2 < old && j < old ? fm[i2 * old + j] : "140");
      cfg.flush_volumes_matrix = out;
    }
    const fv = cfg.flush_volumes_vector;
    if (Array.isArray(fv) && fv.length === old * 2) {
      const out = fv.slice();
      while (out.length < n * 2) out.push(fv[fv.length - 1]);
      cfg.flush_volumes_vector = out;
    }
  }
  for (let i2 = 0; i2 < n; i2++) {
    const c = (colors[i2] || cfg.filament_colour[i2] || "#cccccc").toUpperCase();
    cfg.filament_colour[i2] = c;
    if (Array.isArray(cfg.filament_multi_colour)) cfg.filament_multi_colour[i2] = c;
  }
  files[SETTINGS] = strToU8(JSON.stringify(cfg, null, 4));
  if (n > old) {
    let ms = strFromU8(files["Metadata/model_settings.config"]);
    ms = ms.replace(/<metadata key="(filament_maps|filament_volume_maps)" value="([^"]*)"\/>/g, (m, key, val) => {
      const parts = val.trim().split(/\s+/);
      if (parts.length !== old) return m;
      while (parts.length < n) parts.push(parts[parts.length - 1]);
      return `<metadata key="${key}" value="${parts.join(" ")}"/>`;
    });
    files["Metadata/model_settings.config"] = strToU8(ms);
  }
}
var hex = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join("");
var uuid = () => `${hex(8)}-${hex(4)}-${hex(4)}-${hex(4)}-${hex(12)}`;
function meshXml(verts, tris) {
  const v = [];
  for (let i2 = 0; i2 < verts.length; i2 += 3)
    v.push(`     <vertex x="${+verts[i2].toFixed(6)}" y="${+verts[i2 + 1].toFixed(6)}" z="${+verts[i2 + 2].toFixed(6)}"/>`);
  const t = [];
  for (let i2 = 0; i2 < tris.length; i2 += 3)
    t.push(`     <triangle v1="${tris[i2]}" v2="${tris[i2 + 1]}" v3="${tris[i2 + 2]}"/>`);
  return `   <mesh>
    <vertices>
${v.join("\n")}
    </vertices>
    <triangles>
${t.join("\n")}
    </triangles>
   </mesh>`;
}
function maxObjectId(files) {
  let max2 = 0;
  for (const k of Object.keys(files)) {
    if (!/\.model$/.test(k)) continue;
    for (const m of strFromU8(files[k]).matchAll(/<object[^>]*\sid="(\d+)"/g)) max2 = Math.max(max2, +m[1]);
  }
  return max2;
}
function speck(x2, y, z, s = 0.05) {
  return {
    filament: 1,
    empty: true,
    verts: [x2 + s, y + s, z + s, x2 - s, y - s, z + s, x2 - s, y + s, z - s, x2 + s, y - s, z - s],
    tris: [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3]
  };
}
function patch(files, jobs, colors, labels) {
  const out = {};
  for (const k of Object.keys(files)) out[k] = files[k];
  let nextId = maxObjectId(out) + 1;
  let main = strFromU8(out["3D/3dmodel.model"]);
  let settings = strFromU8(out["Metadata/model_settings.config"]);
  for (const job of jobs) {
    const z = job.zone, b = z.button;
    const inv = invXf(z.modXf);
    const flip = inv ? detXf(inv) < 0 : false;
    const toLocal = (p) => {
      const v = new Array(p.verts.length);
      for (let i2 = 0; i2 < p.verts.length; i2 += 3) {
        const q = inv ? applyXf(inv, [p.verts[i2], p.verts[i2 + 1], p.verts[i2 + 2]]) : [p.verts[i2], p.verts[i2 + 1], p.verts[i2 + 2]];
        v[i2] = q[0];
        v[i2 + 1] = q[1];
        v[i2 + 2] = q[2];
      }
      let t = p.tris;
      if (flip) {
        t = new Array(p.tris.length);
        for (let i2 = 0; i2 < p.tris.length; i2 += 3) {
          t[i2] = p.tris[i2];
          t[i2 + 1] = p.tris[i2 + 2];
          t[i2 + 2] = p.tris[i2 + 1];
        }
      }
      return { filament: p.filament, empty: p.empty, verts: v, tris: t };
    };
    const parts = job.parts.filter((p) => p.tris.length).map(toLocal);
    if (!parts.length) parts.push(toLocal(speck(b.cx, z.objCY, b.topZ - 0.2)));
    let sub = strFromU8(out[z.subPath]);
    const objRe = new RegExp('(<object id="' + b.objId + '">[\\s\\S]*?</object>)');
    const partRe = new RegExp('<part id="' + z.modPartId + '" subtype="modifier_part">[\\s\\S]*?</part>');
    const partTpl = (partRe.exec(settings) || [])[0];
    const compRe = new RegExp('<component\\b[^>]*objectid="' + z.modPartId + '"[^>]*/>');
    const compTpl = (compRe.exec(main) || [])[0];
    if (!partTpl || !compTpl) throw new Error("Button " + b.objId + ": icon placeholder not found.");
    const makePart = (id, p, i2) => partTpl.replace(/<part id="\d+"/, `<part id="${id}"`).replace(/\s*<BambuStudioShape\b[\s\S]*?\/>\s*/g, "\n      ").replace(
      /(<metadata key="name" value=")[^"]*(")/,
      p.empty ? `$1Icons z${z.index + 1} (empty)$2` : `$1Icons z${z.index + 1}.${i2 + 1} (Filament ${p.filament})$2`
    ).replace(/(<metadata key="extruder" value=")\d+(")/, `$1${p.filament}$2`).replace(/(<mesh_stat face_count=")\d+(")/, `$1${p.tris.length / 3}$2`);
    const first = parts[0];
    const meshRe = new RegExp('(<object[^>]*\\sid="' + z.modPartId + '"[^>]*>)[\\s\\S]*?(</object>)');
    if (!meshRe.test(sub)) throw new Error("Icon object " + z.modPartId + " missing in " + z.subPath);
    sub = sub.replace(meshRe, (_, open, close) => open + "\n" + meshXml(first.verts, first.tris) + "\n  " + close);
    settings = settings.replace(objRe, (blk) => blk.replace(partRe, makePart(z.modPartId, first, 0)));
    const extraObjs = [], extraComps = [], extraParts = [];
    for (let i2 = 1; i2 < parts.length; i2++) {
      const id = nextId++;
      extraObjs.push(`  <object id="${id}" p:UUID="${uuid()}" type="model">
${meshXml(parts[i2].verts, parts[i2].tris)}
  </object>`);
      extraComps.push(compTpl.replace(/objectid="\d+"/, `objectid="${id}"`).replace(/p:UUID="[^"]*"/, `p:UUID="${uuid()}"`));
      extraParts.push(makePart(id, parts[i2], i2));
    }
    if (extraObjs.length) {
      sub = sub.replace("</resources>", extraObjs.join("\n") + "\n </resources>");
      main = main.replace(compTpl, compTpl + "\n    " + extraComps.join("\n    "));
      settings = settings.replace(objRe, (blk) => blk.replace(
        new RegExp('(<part id="' + z.modPartId + '" subtype="modifier_part">[\\s\\S]*?</part>)'),
        (_, keep) => keep + "\n    " + extraParts.join("\n    ")
      ));
    }
    out[z.subPath] = strToU8(sub);
  }
  for (const lab of labels || []) {
    const base = lab.base;
    const parts = (lab.parts || []).filter((p) => p.tris.length);
    if (!parts.length) continue;
    const objBlkRe = new RegExp('(<object[^>]*\\sid="' + base.objId + '"[^>]*>[\\s\\S]*?)(</components>)');
    if (!objBlkRe.test(main)) continue;
    const anyComp = /<component\b[^>]*\/>/.exec(
      (new RegExp('<object[^>]*\\sid="' + base.objId + '"[^>]*>[\\s\\S]*?</object>').exec(main) || [""])[0]
    );
    const tplPart = /<part id="\d+" subtype="modifier_part">[\s\S]*?<\/part>/.exec(settings);
    if (!anyComp || !tplPart) continue;
    let sub = strFromU8(out[base.subPath]);
    const newObjs = [], newComps = [], newParts = [];
    parts.forEach((p, i2) => {
      const id = nextId++;
      newObjs.push(`  <object id="${id}" p:UUID="${uuid()}" type="model">
${meshXml(p.verts, p.tris)}
  </object>`);
      newComps.push(anyComp[0].replace(/objectid="\d+"/, `objectid="${id}"`).replace(/p:UUID="[^"]*"/, `p:UUID="${uuid()}"`).replace(/transform="[^"]*"/, 'transform="1 0 0 0 1 0 0 0 1 0 0 0"'));
      newParts.push(tplPart[0].replace(/<part id="\d+"/, `<part id="${id}"`).replace(/\s*<BambuStudioShape\b[\s\S]*?\/>\s*/g, "\n      ").replace(/(<metadata key="name" value=")[^"]*(")/, `$1${lab.name || "Label"}${parts.length > 1 ? " " + (i2 + 1) : ""}$2`).replace(/(<metadata key="matrix" value=")[^"]*(")/, "$11 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1$2").replace(/(<metadata key="extruder" value=")\d+(")/, `$1${p.filament}$2`).replace(/(<mesh_stat face_count=")\d+(")/, `$1${p.tris.length / 3}$2`));
    });
    sub = sub.replace("</resources>", newObjs.join("\n") + "\n </resources>");
    out[base.subPath] = strToU8(sub);
    main = main.replace(objBlkRe, (_, head, close) => head + "    " + newComps.join("\n    ") + "\n   " + close);
    const objRe = new RegExp('(<object id="' + base.objId + '">[\\s\\S]*?)(</object>)');
    settings = settings.replace(objRe, (_, head, close) => head + "  " + newParts.join("\n    ") + "\n  " + close);
  }
  out["3D/3dmodel.model"] = strToU8(main);
  out["Metadata/model_settings.config"] = strToU8(settings);
  evenLayerRanges(out, settings);
  if (colors && colors.length) writeFilaments(out, colors);
  return zipSync(out, { level: 6 });
}
function evenLayerRanges(out, settings) {
  const path = "Metadata/layer_config_ranges.xml";
  if (!out[path]) return;
  const xml = strFromU8(out[path]);
  const have = /* @__PURE__ */ new Map();
  for (const m of xml.matchAll(/<object id="(\d+)"\s*>([\s\S]*?)<\/object>/g))
    have.set(m[1], m[2].replace(/^\s*\n|\s+$/g, ""));
  if (!have.size) return;
  const ids = [...settings.matchAll(/<object id="(\d+)"/g)].map((m) => m[1]);
  if (!ids.length) return;
  const tally = /* @__PURE__ */ new Map();
  for (const id of ids) {
    const b = have.get(id);
    if (b) tally.set(b, (tally.get(b) || 0) + 1);
  }
  if (!tally.size) return;
  const block = [...tally].sort((a, b) => b[1] - a[1])[0][0];
  if (ids.every((id) => have.get(id) === block)) return;
  const body = ids.map((id) => ' <object id="' + id + '">\n' + block + "\n </object>").join("\n");
  out[path] = strToU8('<?xml version="1.0" encoding="utf-8"?>\n<objects>\n' + body + "\n</objects>\n");
}

// app/lib/earcut.js
function earcut(data, holeIndices, dim) {
  dim = dim || 2;
  var hasHoles = holeIndices && holeIndices.length, outerLen = hasHoles ? holeIndices[0] * dim : data.length, outerNode = linkedList(data, 0, outerLen, dim, true), triangles = [];
  if (!outerNode || outerNode.next === outerNode.prev) return triangles;
  var minX, minY, maxX, maxY, x2, y, invSize;
  if (hasHoles) outerNode = eliminateHoles(data, holeIndices, outerNode, dim);
  if (data.length > 80 * dim) {
    minX = maxX = data[0];
    minY = maxY = data[1];
    for (var i2 = dim; i2 < outerLen; i2 += dim) {
      x2 = data[i2];
      y = data[i2 + 1];
      if (x2 < minX) minX = x2;
      if (y < minY) minY = y;
      if (x2 > maxX) maxX = x2;
      if (y > maxY) maxY = y;
    }
    invSize = Math.max(maxX - minX, maxY - minY);
    invSize = invSize !== 0 ? 32767 / invSize : 0;
  }
  earcutLinked(outerNode, triangles, dim, minX, minY, invSize, 0);
  return triangles;
}
function linkedList(data, start, end, dim, clockwise) {
  var i2, last;
  if (clockwise === signedArea(data, start, end, dim) > 0) {
    for (i2 = start; i2 < end; i2 += dim) last = insertNode(i2, data[i2], data[i2 + 1], last);
  } else {
    for (i2 = end - dim; i2 >= start; i2 -= dim) last = insertNode(i2, data[i2], data[i2 + 1], last);
  }
  if (last && equals(last, last.next)) {
    removeNode(last);
    last = last.next;
  }
  return last;
}
function filterPoints(start, end) {
  if (!start) return start;
  if (!end) end = start;
  var p = start, again;
  do {
    again = false;
    if (!p.steiner && (equals(p, p.next) || area(p.prev, p, p.next) === 0)) {
      removeNode(p);
      p = end = p.prev;
      if (p === p.next) break;
      again = true;
    } else {
      p = p.next;
    }
  } while (again || p !== end);
  return end;
}
function earcutLinked(ear, triangles, dim, minX, minY, invSize, pass) {
  if (!ear) return;
  if (!pass && invSize) indexCurve(ear, minX, minY, invSize);
  var stop = ear, prev, next;
  while (ear.prev !== ear.next) {
    prev = ear.prev;
    next = ear.next;
    if (invSize ? isEarHashed(ear, minX, minY, invSize) : isEar(ear)) {
      triangles.push(prev.i / dim | 0);
      triangles.push(ear.i / dim | 0);
      triangles.push(next.i / dim | 0);
      removeNode(ear);
      ear = next.next;
      stop = next.next;
      continue;
    }
    ear = next;
    if (ear === stop) {
      if (!pass) {
        earcutLinked(filterPoints(ear), triangles, dim, minX, minY, invSize, 1);
      } else if (pass === 1) {
        ear = cureLocalIntersections(filterPoints(ear), triangles, dim);
        earcutLinked(ear, triangles, dim, minX, minY, invSize, 2);
      } else if (pass === 2) {
        splitEarcut(ear, triangles, dim, minX, minY, invSize);
      }
      break;
    }
  }
}
function isEar(ear) {
  var a = ear.prev, b = ear, c = ear.next;
  if (area(a, b, c) >= 0) return false;
  var ax = a.x, bx = b.x, cx = c.x, ay = a.y, by = b.y, cy = c.y;
  var x0 = ax < bx ? ax < cx ? ax : cx : bx < cx ? bx : cx, y0 = ay < by ? ay < cy ? ay : cy : by < cy ? by : cy, x1 = ax > bx ? ax > cx ? ax : cx : bx > cx ? bx : cx, y1 = ay > by ? ay > cy ? ay : cy : by > cy ? by : cy;
  var p = c.next;
  while (p !== a) {
    if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 && pointInTriangle(ax, ay, bx, by, cx, cy, p.x, p.y) && area(p.prev, p, p.next) >= 0) return false;
    p = p.next;
  }
  return true;
}
function isEarHashed(ear, minX, minY, invSize) {
  var a = ear.prev, b = ear, c = ear.next;
  if (area(a, b, c) >= 0) return false;
  var ax = a.x, bx = b.x, cx = c.x, ay = a.y, by = b.y, cy = c.y;
  var x0 = ax < bx ? ax < cx ? ax : cx : bx < cx ? bx : cx, y0 = ay < by ? ay < cy ? ay : cy : by < cy ? by : cy, x1 = ax > bx ? ax > cx ? ax : cx : bx > cx ? bx : cx, y1 = ay > by ? ay > cy ? ay : cy : by > cy ? by : cy;
  var minZ = zOrder(x0, y0, minX, minY, invSize), maxZ = zOrder(x1, y1, minX, minY, invSize);
  var p = ear.prevZ, n = ear.nextZ;
  while (p && p.z >= minZ && n && n.z <= maxZ) {
    if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 && p !== a && p !== c && pointInTriangle(ax, ay, bx, by, cx, cy, p.x, p.y) && area(p.prev, p, p.next) >= 0) return false;
    p = p.prevZ;
    if (n.x >= x0 && n.x <= x1 && n.y >= y0 && n.y <= y1 && n !== a && n !== c && pointInTriangle(ax, ay, bx, by, cx, cy, n.x, n.y) && area(n.prev, n, n.next) >= 0) return false;
    n = n.nextZ;
  }
  while (p && p.z >= minZ) {
    if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 && p !== a && p !== c && pointInTriangle(ax, ay, bx, by, cx, cy, p.x, p.y) && area(p.prev, p, p.next) >= 0) return false;
    p = p.prevZ;
  }
  while (n && n.z <= maxZ) {
    if (n.x >= x0 && n.x <= x1 && n.y >= y0 && n.y <= y1 && n !== a && n !== c && pointInTriangle(ax, ay, bx, by, cx, cy, n.x, n.y) && area(n.prev, n, n.next) >= 0) return false;
    n = n.nextZ;
  }
  return true;
}
function cureLocalIntersections(start, triangles, dim) {
  var p = start;
  do {
    var a = p.prev, b = p.next.next;
    if (!equals(a, b) && intersects(a, p, p.next, b) && locallyInside(a, b) && locallyInside(b, a)) {
      triangles.push(a.i / dim | 0);
      triangles.push(p.i / dim | 0);
      triangles.push(b.i / dim | 0);
      removeNode(p);
      removeNode(p.next);
      p = start = b;
    }
    p = p.next;
  } while (p !== start);
  return filterPoints(p);
}
function splitEarcut(start, triangles, dim, minX, minY, invSize) {
  var a = start;
  do {
    var b = a.next.next;
    while (b !== a.prev) {
      if (a.i !== b.i && isValidDiagonal(a, b)) {
        var c = splitPolygon(a, b);
        a = filterPoints(a, a.next);
        c = filterPoints(c, c.next);
        earcutLinked(a, triangles, dim, minX, minY, invSize, 0);
        earcutLinked(c, triangles, dim, minX, minY, invSize, 0);
        return;
      }
      b = b.next;
    }
    a = a.next;
  } while (a !== start);
}
function eliminateHoles(data, holeIndices, outerNode, dim) {
  var queue = [], i2, len, start, end, list;
  for (i2 = 0, len = holeIndices.length; i2 < len; i2++) {
    start = holeIndices[i2] * dim;
    end = i2 < len - 1 ? holeIndices[i2 + 1] * dim : data.length;
    list = linkedList(data, start, end, dim, false);
    if (list === list.next) list.steiner = true;
    queue.push(getLeftmost(list));
  }
  queue.sort(compareX);
  for (i2 = 0; i2 < queue.length; i2++) {
    outerNode = eliminateHole(queue[i2], outerNode);
  }
  return outerNode;
}
function compareX(a, b) {
  return a.x - b.x;
}
function eliminateHole(hole, outerNode) {
  var bridge = findHoleBridge(hole, outerNode);
  if (!bridge) {
    return outerNode;
  }
  var bridgeReverse = splitPolygon(bridge, hole);
  filterPoints(bridgeReverse, bridgeReverse.next);
  return filterPoints(bridge, bridge.next);
}
function findHoleBridge(hole, outerNode) {
  var p = outerNode, hx = hole.x, hy = hole.y, qx = -Infinity, m;
  do {
    if (hy <= p.y && hy >= p.next.y && p.next.y !== p.y) {
      var x2 = p.x + (hy - p.y) * (p.next.x - p.x) / (p.next.y - p.y);
      if (x2 <= hx && x2 > qx) {
        qx = x2;
        m = p.x < p.next.x ? p : p.next;
        if (x2 === hx) return m;
      }
    }
    p = p.next;
  } while (p !== outerNode);
  if (!m) return null;
  var stop = m, mx = m.x, my = m.y, tanMin = Infinity, tan;
  p = m;
  do {
    if (hx >= p.x && p.x >= mx && hx !== p.x && pointInTriangle(hy < my ? hx : qx, hy, mx, my, hy < my ? qx : hx, hy, p.x, p.y)) {
      tan = Math.abs(hy - p.y) / (hx - p.x);
      if (locallyInside(p, hole) && (tan < tanMin || tan === tanMin && (p.x > m.x || p.x === m.x && sectorContainsSector(m, p)))) {
        m = p;
        tanMin = tan;
      }
    }
    p = p.next;
  } while (p !== stop);
  return m;
}
function sectorContainsSector(m, p) {
  return area(m.prev, m, p.prev) < 0 && area(p.next, m, m.next) < 0;
}
function indexCurve(start, minX, minY, invSize) {
  var p = start;
  do {
    if (p.z === 0) p.z = zOrder(p.x, p.y, minX, minY, invSize);
    p.prevZ = p.prev;
    p.nextZ = p.next;
    p = p.next;
  } while (p !== start);
  p.prevZ.nextZ = null;
  p.prevZ = null;
  sortLinked(p);
}
function sortLinked(list) {
  var i2, p, q, e, tail, numMerges, pSize, qSize, inSize = 1;
  do {
    p = list;
    list = null;
    tail = null;
    numMerges = 0;
    while (p) {
      numMerges++;
      q = p;
      pSize = 0;
      for (i2 = 0; i2 < inSize; i2++) {
        pSize++;
        q = q.nextZ;
        if (!q) break;
      }
      qSize = inSize;
      while (pSize > 0 || qSize > 0 && q) {
        if (pSize !== 0 && (qSize === 0 || !q || p.z <= q.z)) {
          e = p;
          p = p.nextZ;
          pSize--;
        } else {
          e = q;
          q = q.nextZ;
          qSize--;
        }
        if (tail) tail.nextZ = e;
        else list = e;
        e.prevZ = tail;
        tail = e;
      }
      p = q;
    }
    tail.nextZ = null;
    inSize *= 2;
  } while (numMerges > 1);
  return list;
}
function zOrder(x2, y, minX, minY, invSize) {
  x2 = (x2 - minX) * invSize | 0;
  y = (y - minY) * invSize | 0;
  x2 = (x2 | x2 << 8) & 16711935;
  x2 = (x2 | x2 << 4) & 252645135;
  x2 = (x2 | x2 << 2) & 858993459;
  x2 = (x2 | x2 << 1) & 1431655765;
  y = (y | y << 8) & 16711935;
  y = (y | y << 4) & 252645135;
  y = (y | y << 2) & 858993459;
  y = (y | y << 1) & 1431655765;
  return x2 | y << 1;
}
function getLeftmost(start) {
  var p = start, leftmost = start;
  do {
    if (p.x < leftmost.x || p.x === leftmost.x && p.y < leftmost.y) leftmost = p;
    p = p.next;
  } while (p !== start);
  return leftmost;
}
function pointInTriangle(ax, ay, bx, by, cx, cy, px, py) {
  return (cx - px) * (ay - py) >= (ax - px) * (cy - py) && (ax - px) * (by - py) >= (bx - px) * (ay - py) && (bx - px) * (cy - py) >= (cx - px) * (by - py);
}
function isValidDiagonal(a, b) {
  return a.next.i !== b.i && a.prev.i !== b.i && !intersectsPolygon(a, b) && // dones't intersect other edges
  (locallyInside(a, b) && locallyInside(b, a) && middleInside(a, b) && // locally visible
  (area(a.prev, a, b.prev) || area(a, b.prev, b)) || // does not create opposite-facing sectors
  equals(a, b) && area(a.prev, a, a.next) > 0 && area(b.prev, b, b.next) > 0);
}
function area(p, q, r) {
  return (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y);
}
function equals(p1, p2) {
  return p1.x === p2.x && p1.y === p2.y;
}
function intersects(p1, q1, p2, q2) {
  var o1 = sign(area(p1, q1, p2));
  var o2 = sign(area(p1, q1, q2));
  var o3 = sign(area(p2, q2, p1));
  var o4 = sign(area(p2, q2, q1));
  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSegment(p1, p2, q1)) return true;
  if (o2 === 0 && onSegment(p1, q2, q1)) return true;
  if (o3 === 0 && onSegment(p2, p1, q2)) return true;
  if (o4 === 0 && onSegment(p2, q1, q2)) return true;
  return false;
}
function onSegment(p, q, r) {
  return q.x <= Math.max(p.x, r.x) && q.x >= Math.min(p.x, r.x) && q.y <= Math.max(p.y, r.y) && q.y >= Math.min(p.y, r.y);
}
function sign(num) {
  return num > 0 ? 1 : num < 0 ? -1 : 0;
}
function intersectsPolygon(a, b) {
  var p = a;
  do {
    if (p.i !== a.i && p.next.i !== a.i && p.i !== b.i && p.next.i !== b.i && intersects(p, p.next, a, b)) return true;
    p = p.next;
  } while (p !== a);
  return false;
}
function locallyInside(a, b) {
  return area(a.prev, a, a.next) < 0 ? area(a, b, a.next) >= 0 && area(a, a.prev, b) >= 0 : area(a, b, a.prev) < 0 || area(a, a.next, b) < 0;
}
function middleInside(a, b) {
  var p = a, inside = false, px = (a.x + b.x) / 2, py = (a.y + b.y) / 2;
  do {
    if (p.y > py !== p.next.y > py && p.next.y !== p.y && px < (p.next.x - p.x) * (py - p.y) / (p.next.y - p.y) + p.x)
      inside = !inside;
    p = p.next;
  } while (p !== a);
  return inside;
}
function splitPolygon(a, b) {
  var a2 = new Node(a.i, a.x, a.y), b22 = new Node(b.i, b.x, b.y), an = a.next, bp = b.prev;
  a.next = b;
  b.prev = a;
  a2.next = an;
  an.prev = a2;
  b22.next = a2;
  a2.prev = b22;
  bp.next = b22;
  b22.prev = bp;
  return b22;
}
function insertNode(i2, x2, y, last) {
  var p = new Node(i2, x2, y);
  if (!last) {
    p.prev = p;
    p.next = p;
  } else {
    p.next = last.next;
    p.prev = last;
    last.next.prev = p;
    last.next = p;
  }
  return p;
}
function removeNode(p) {
  p.next.prev = p.prev;
  p.prev.next = p.next;
  if (p.prevZ) p.prevZ.nextZ = p.nextZ;
  if (p.nextZ) p.nextZ.prevZ = p.prevZ;
}
function Node(i2, x2, y) {
  this.i = i2;
  this.x = x2;
  this.y = y;
  this.prev = null;
  this.next = null;
  this.z = 0;
  this.prevZ = null;
  this.nextZ = null;
  this.steiner = false;
}
earcut.deviation = function(data, holeIndices, dim, triangles) {
  var hasHoles = holeIndices && holeIndices.length;
  var outerLen = hasHoles ? holeIndices[0] * dim : data.length;
  var polygonArea = Math.abs(signedArea(data, 0, outerLen, dim));
  if (hasHoles) {
    for (var i2 = 0, len = holeIndices.length; i2 < len; i2++) {
      var start = holeIndices[i2] * dim;
      var end = i2 < len - 1 ? holeIndices[i2 + 1] * dim : data.length;
      polygonArea -= Math.abs(signedArea(data, start, end, dim));
    }
  }
  var trianglesArea = 0;
  for (i2 = 0; i2 < triangles.length; i2 += 3) {
    var a = triangles[i2] * dim;
    var b = triangles[i2 + 1] * dim;
    var c = triangles[i2 + 2] * dim;
    trianglesArea += Math.abs(
      (data[a] - data[c]) * (data[b + 1] - data[a + 1]) - (data[a] - data[b]) * (data[c + 1] - data[a + 1])
    );
  }
  return polygonArea === 0 && trianglesArea === 0 ? 0 : Math.abs((trianglesArea - polygonArea) / polygonArea);
};
function signedArea(data, start, end, dim) {
  var sum = 0;
  for (var i2 = start, j = end - dim; i2 < end; i2 += dim) {
    sum += (data[j] - data[i2]) * (data[i2 + 1] + data[j + 1]);
    j = i2;
  }
  return sum;
}
earcut.flatten = function(data) {
  var dim = data[0][0].length, result = { vertices: [], holes: [], dimensions: dim }, holeIndex = 0;
  for (var i2 = 0; i2 < data.length; i2++) {
    for (var j = 0; j < data[i2].length; j++) {
      for (var d = 0; d < dim; d++) result.vertices.push(data[i2][j][d]);
    }
    if (i2 > 0) {
      holeIndex += data[i2 - 1].length;
      result.holes.push(holeIndex);
    }
  }
  return result;
};
var earcut_default = earcut;

// app/lib/geom.js
function tokenize(d) {
  const out = [];
  const re = /([MmLlHhVvCcSsQqTtAaZz])|([+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?)/g;
  let m;
  while ((m = re.exec(d)) !== null) {
    if (m[1]) out.push({ cmd: m[1] });
    else out.push({ num: parseFloat(m[2]) });
  }
  return out;
}
var ARGC = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 4 - 2, A: 7, Z: 0 };
function flattenPath(d, tol = 0.03) {
  const toks = tokenize(d);
  const subs = [];
  let pts = null;
  let x2 = 0, y = 0, sx = 0, sy = 0;
  let prevCtrl = null, prevQCtrl = null, prevCmd = "";
  let i2 = 0;
  const push = (px, py) => {
    if (!pts) return;
    const n = pts.length;
    if (n >= 2 && Math.abs(pts[n - 2] - px) < 1e-9 && Math.abs(pts[n - 1] - py) < 1e-9) return;
    pts.push(px, py);
  };
  const open = (px, py) => {
    if (pts && pts.length >= 6) subs.push(pts);
    pts = [px, py];
    sx = px;
    sy = py;
  };
  const close = () => {
    if (pts) {
      while (pts.length >= 4 && Math.abs(pts[pts.length - 2] - pts[0]) < 1e-9 && Math.abs(pts[pts.length - 1] - pts[1]) < 1e-9) pts.length -= 2;
      if (pts.length >= 6) subs.push(pts);
    }
    pts = null;
  };
  let cmd = "";
  while (i2 < toks.length) {
    if (toks[i2].cmd !== void 0) {
      cmd = toks[i2].cmd;
      i2++;
    } else if (!cmd) {
      i2++;
      continue;
    }
    const up = cmd.toUpperCase();
    const rel = cmd !== up;
    const need = up === "T" ? 2 : ARGC[up] ?? 0;
    const a = [];
    for (let k = 0; k < need; k++) {
      while (i2 < toks.length && toks[i2].cmd !== void 0) break;
      if (i2 >= toks.length || toks[i2].num === void 0) break;
      a.push(toks[i2].num);
      i2++;
    }
    if (a.length < need) {
      if (up !== "Z") break;
    }
    if (up === "M") {
      const nx = rel ? x2 + a[0] : a[0], ny = rel ? y + a[1] : a[1];
      close();
      open(nx, ny);
      x2 = nx;
      y = ny;
      cmd = rel ? "l" : "L";
      prevCtrl = prevQCtrl = null;
    } else if (up === "L") {
      x2 = rel ? x2 + a[0] : a[0];
      y = rel ? y + a[1] : a[1];
      push(x2, y);
      prevCtrl = prevQCtrl = null;
    } else if (up === "H") {
      x2 = rel ? x2 + a[0] : a[0];
      push(x2, y);
      prevCtrl = prevQCtrl = null;
    } else if (up === "V") {
      y = rel ? y + a[0] : a[0];
      push(x2, y);
      prevCtrl = prevQCtrl = null;
    } else if (up === "C" || up === "S") {
      let c1x, c1y, c2x, c2y, ex, ey;
      if (up === "C") {
        c1x = rel ? x2 + a[0] : a[0];
        c1y = rel ? y + a[1] : a[1];
        c2x = rel ? x2 + a[2] : a[2];
        c2y = rel ? y + a[3] : a[3];
        ex = rel ? x2 + a[4] : a[4];
        ey = rel ? y + a[5] : a[5];
      } else {
        const r = prevCtrl && "CS".includes(prevCmd) ? [2 * x2 - prevCtrl[0], 2 * y - prevCtrl[1]] : [x2, y];
        c1x = r[0];
        c1y = r[1];
        c2x = rel ? x2 + a[0] : a[0];
        c2y = rel ? y + a[1] : a[1];
        ex = rel ? x2 + a[2] : a[2];
        ey = rel ? y + a[3] : a[3];
      }
      cubic(push, x2, y, c1x, c1y, c2x, c2y, ex, ey, tol);
      prevCtrl = [c2x, c2y];
      prevQCtrl = null;
      x2 = ex;
      y = ey;
    } else if (up === "Q" || up === "T") {
      let qx, qy, ex, ey;
      if (up === "Q") {
        qx = rel ? x2 + a[0] : a[0];
        qy = rel ? y + a[1] : a[1];
        ex = rel ? x2 + a[2] : a[2];
        ey = rel ? y + a[3] : a[3];
      } else {
        const r = prevQCtrl && "QT".includes(prevCmd) ? [2 * x2 - prevQCtrl[0], 2 * y - prevQCtrl[1]] : [x2, y];
        qx = r[0];
        qy = r[1];
        ex = rel ? x2 + a[0] : a[0];
        ey = rel ? y + a[1] : a[1];
      }
      cubic(
        push,
        x2,
        y,
        x2 + 2 / 3 * (qx - x2),
        y + 2 / 3 * (qy - y),
        ex + 2 / 3 * (qx - ex),
        ey + 2 / 3 * (qy - ey),
        ex,
        ey,
        tol
      );
      prevQCtrl = [qx, qy];
      prevCtrl = null;
      x2 = ex;
      y = ey;
    } else if (up === "A") {
      const ex = rel ? x2 + a[5] : a[5], ey = rel ? y + a[6] : a[6];
      arc(push, x2, y, a[0], a[1], a[2], !!a[3], !!a[4], ex, ey, tol);
      x2 = ex;
      y = ey;
      prevCtrl = prevQCtrl = null;
    } else if (up === "Z") {
      push(sx, sy);
      close();
      x2 = sx;
      y = sy;
      prevCtrl = prevQCtrl = null;
    }
    prevCmd = up;
  }
  close();
  return subs;
}
function cubic(push, x0, y0, x1, y1, x2, y2, x3, y3, tol, depth = 0) {
  const dx = x3 - x0, dy = y3 - y0;
  let d1 = Math.abs((x1 - x3) * dy - (y1 - y3) * dx);
  let d2 = Math.abs((x2 - x3) * dy - (y2 - y3) * dx);
  const dd = (d1 + d2) * (d1 + d2);
  if (depth > 18 || dd < tol * (dx * dx + dy * dy)) {
    push(x3, y3);
    return;
  }
  const x01 = (x0 + x1) / 2, y01 = (y0 + y1) / 2;
  const x12 = (x1 + x2) / 2, y12 = (y1 + y2) / 2;
  const x23 = (x2 + x3) / 2, y23 = (y2 + y3) / 2;
  const a = (x01 + x12) / 2, b = (y01 + y12) / 2;
  const c = (x12 + x23) / 2, e = (y12 + y23) / 2;
  const mx = (a + c) / 2, my = (b + e) / 2;
  cubic(push, x0, y0, x01, y01, a, b, mx, my, tol, depth + 1);
  cubic(push, mx, my, c, e, x23, y23, x3, y3, tol, depth + 1);
}
function arc(push, x0, y0, rx, ry, rot, largeArc, sweep, x1, y1, tol) {
  if (rx === 0 || ry === 0) {
    push(x1, y1);
    return;
  }
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const phi = rot * Math.PI / 180, cp = Math.cos(phi), sp = Math.sin(phi);
  const dx2 = (x0 - x1) / 2, dy2 = (y0 - y1) / 2;
  const x1p = cp * dx2 + sp * dy2, y1p = -sp * dx2 + cp * dy2;
  let lam = x1p * x1p / (rx * rx) + y1p * y1p / (ry * ry);
  if (lam > 1) {
    const s = Math.sqrt(lam);
    rx *= s;
    ry *= s;
  }
  let num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  let den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let co = Math.sqrt(Math.max(0, num / den));
  if (largeArc === sweep) co = -co;
  const cxp = co * rx * y1p / ry, cyp = -co * ry * x1p / rx;
  const cx = cp * cxp - sp * cyp + (x0 + x1) / 2;
  const cy = sp * cxp + cp * cyp + (y0 + y1) / 2;
  const ang = (ux, uy, vx, vy) => {
    const d = Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy));
    let t = Math.acos(Math.min(1, Math.max(-1, (ux * vx + uy * vy) / d)));
    if (ux * vy - uy * vx < 0) t = -t;
    return t;
  };
  const th0 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dth = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && dth > 0) dth -= 2 * Math.PI;
  if (sweep && dth < 0) dth += 2 * Math.PI;
  const n = Math.max(2, Math.ceil(Math.abs(dth) / (Math.PI / 2) * 4 + Math.sqrt(Math.max(rx, ry) / Math.max(tol, 1e-4))));
  for (let k = 1; k <= n; k++) {
    const t = th0 + dth * k / n;
    const ex = cx + rx * Math.cos(t) * cp - ry * Math.sin(t) * sp;
    const ey = cy + rx * Math.cos(t) * sp + ry * Math.sin(t) * cp;
    push(ex, ey);
  }
}
function svgToRings(svgText, tol = 0.03) {
  const vb = /viewBox\s*=\s*"([^"]+)"/i.exec(svgText);
  let box = [0, 0, 24, 24];
  if (vb) {
    const n = vb[1].trim().split(/[\s,]+/).map(Number);
    if (n.length === 4 && n.every((v) => isFinite(v))) box = n;
  } else {
    const w = /\swidth\s*=\s*"([\d.]+)/i.exec(svgText), h = /\sheight\s*=\s*"([\d.]+)/i.exec(svgText);
    if (w && h) box = [0, 0, parseFloat(w[1]), parseFloat(h[1])];
  }
  let rings = [];
  for (const m of svgText.matchAll(/<path\b[^>]*\sd\s*=\s*"([^"]*)"/gi)) {
    rings = rings.concat(flattenPath(m[1], tol));
  }
  for (const m of svgText.matchAll(/<rect\b([^>]*)>/gi)) {
    const g = (k) => {
      const r = new RegExp(k + '\\s*=\\s*"([^"]*)"').exec(m[1]);
      return r ? parseFloat(r[1]) : 0;
    };
    const x2 = g("x"), y = g("y"), w = g("width"), h = g("height");
    if (w > 0 && h > 0) rings.push([x2, y, x2 + w, y, x2 + w, y + h, x2, y + h]);
  }
  for (const m of svgText.matchAll(/<circle\b([^>]*)>/gi)) {
    const g = (k) => {
      const r2 = new RegExp(k + '\\s*=\\s*"([^"]*)"').exec(m[1]);
      return r2 ? parseFloat(r2[1]) : 0;
    };
    const cx = g("cx"), cy = g("cy"), r = g("r");
    if (r > 0) {
      const p = [];
      const n = Math.max(16, Math.ceil(r / Math.max(tol, 1e-3)));
      for (let k = 0; k < n; k++) {
        const t = k / n * 2 * Math.PI;
        p.push(cx + r * Math.cos(t), cy + r * Math.sin(t));
      }
      rings.push(p);
    }
  }
  for (const m of svgText.matchAll(/<polygon\b[^>]*\spoints\s*=\s*"([^"]*)"/gi)) {
    const n = m[1].trim().split(/[\s,]+/).map(Number).filter((v) => isFinite(v));
    if (n.length >= 6) rings.push(n);
  }
  return { rings, box };
}
function signedArea2(p) {
  let a = 0;
  for (let i2 = 0, n = p.length / 2; i2 < n; i2++) {
    const j = (i2 + 1) % n;
    a += p[2 * i2] * p[2 * j + 1] - p[2 * j] * p[2 * i2 + 1];
  }
  return a / 2;
}
function cleanRing(p) {
  let pts = [];
  for (let i2 = 0; i2 < p.length; i2 += 2) {
    const n = pts.length;
    if (n >= 2 && Math.hypot(pts[n - 2] - p[i2], pts[n - 1] - p[i2 + 1]) < 1e-9) continue;
    pts.push(p[i2], p[i2 + 1]);
  }
  while (pts.length >= 4 && Math.hypot(pts[pts.length - 2] - pts[0], pts[pts.length - 1] - pts[1]) < 1e-9) pts.length -= 2;
  let changed = true;
  while (changed && pts.length > 6) {
    changed = false;
    const out = [];
    const n = pts.length / 2;
    for (let i2 = 0; i2 < n; i2++) {
      const pi = (i2 - 1 + n) % n, ni = (i2 + 1) % n;
      const ax = pts[2 * pi], ay = pts[2 * pi + 1];
      const bx = pts[2 * i2], by = pts[2 * i2 + 1];
      const cx = pts[2 * ni], cy = pts[2 * ni + 1];
      const cross = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      const scale = Math.hypot(bx - ax, by - ay) * Math.hypot(cx - bx, cy - by);
      if (Math.abs(cross) <= 1e-9 * Math.max(scale, 1e-6)) {
        changed = true;
        continue;
      }
      out.push(bx, by);
    }
    if (out.length < 6) break;
    pts = out;
  }
  return pts;
}
function pointInRing(px, py, p) {
  let inside = false;
  for (let i2 = 0, n = p.length / 2, j = n - 1; i2 < n; j = i2++) {
    const xi = p[2 * i2], yi = p[2 * i2 + 1], xj = p[2 * j], yj = p[2 * j + 1];
    if (yi > py !== yj > py && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function ringInside(inner, outer) {
  const n = inner.length / 2;
  const step = Math.max(1, Math.floor(n / 40));
  for (let i2 = 0; i2 < n; i2 += step) {
    if (!pointInRing(inner[2 * i2], inner[2 * i2 + 1], outer)) return false;
  }
  return true;
}
function groupRings(rings) {
  const keep = rings.filter((r) => r.length >= 6 && Math.abs(signedArea2(r)) > 1e-9);
  const inside = keep.map(() => []);
  for (let i2 = 0; i2 < keep.length; i2++)
    for (let j = 0; j < keep.length; j++)
      if (i2 !== j && ringInside(keep[i2], keep[j])) inside[i2].push(j);
  const depth = inside.map((a) => a.length);
  const polys = [];
  const slot = new Array(keep.length).fill(-1);
  keep.forEach((r, i2) => {
    if (depth[i2] % 2 === 0) {
      slot[i2] = polys.length;
      polys.push({ outer: r, holes: [], idx: i2 });
    }
  });
  keep.forEach((r, i2) => {
    if (depth[i2] % 2 === 0) return;
    let best = -1, bestD = -1;
    for (const j of inside[i2]) {
      if (depth[j] % 2 === 0 && depth[j] > bestD) {
        best = j;
        bestD = depth[j];
      }
    }
    if (best >= 0 && slot[best] >= 0) polys[slot[best]].holes.push(r);
  });
  return polys;
}
function splitPinchVertices(flat, idx) {
  const nT = idx.length / 3;
  const inc = /* @__PURE__ */ new Map(), em = /* @__PURE__ */ new Map();
  for (let t = 0; t < nT; t++) for (let k = 0; k < 3; k++) {
    const v = idx[3 * t + k];
    let a = inc.get(v);
    if (!a) inc.set(v, a = []);
    a.push(t);
    const b = idx[3 * t + (k + 1) % 3];
    const key = v < b ? v + ":" + b : b + ":" + v;
    let l = em.get(key);
    if (!l) em.set(key, l = []);
    l.push(t);
  }
  const out = Array.from(idx), verts = Array.from(flat);
  for (const [v, ts] of inc) {
    if (ts.length < 2) continue;
    const set = new Set(ts), seen = /* @__PURE__ */ new Set(), comps = [];
    for (const s of ts) {
      if (seen.has(s)) continue;
      const comp = [], stack = [s];
      seen.add(s);
      while (stack.length) {
        const t = stack.pop();
        comp.push(t);
        for (let k = 0; k < 3; k++) {
          const a = idx[3 * t + k], b = idx[3 * t + (k + 1) % 3];
          if (a !== v && b !== v) continue;
          const w = a === v ? b : a;
          const key = v < w ? v + ":" + w : w + ":" + v;
          for (const t2 of em.get(key) || [])
            if (!seen.has(t2) && set.has(t2)) {
              seen.add(t2);
              stack.push(t2);
            }
        }
      }
      comps.push(comp);
    }
    for (let c = 1; c < comps.length; c++) {
      const nv = verts.length / 2;
      verts.push(flat[2 * v], flat[2 * v + 1]);
      for (const t of comps[c]) for (let k = 0; k < 3; k++) if (out[3 * t + k] === v) out[3 * t + k] = nv;
    }
  }
  return { flat: verts, idx: out };
}
function extrude(polys, z0, z1, map) {
  const verts = [];
  const tris = [];
  const addV = (x2, y, z) => {
    verts.push(x2, y, z);
    return verts.length / 3 - 1;
  };
  const addT = (a, b, c) => {
    tris.push(a, b, c);
  };
  for (const poly of polys) {
    const mapRing = (p, wantPositive) => {
      const o = new Array(p.length);
      for (let i2 = 0; i2 < p.length; i2 += 2) {
        const [X, Y] = map(p[i2], p[i2 + 1]);
        o[i2] = X;
        o[i2 + 1] = Y;
      }
      const pos = signedArea2(o) > 0;
      if (pos !== wantPositive) {
        const r = [];
        for (let i2 = o.length - 2; i2 >= 0; i2 -= 2) r.push(o[i2], o[i2 + 1]);
        return r;
      }
      return o;
    };
    const ringPts = [mapRing(poly.outer, true), ...poly.holes.map((h) => mapRing(h, false))].map(cleanRing).filter((r) => r.length >= 6);
    if (!ringPts.length) continue;
    let flat = [];
    const holeIdx = [];
    for (let r = 0; r < ringPts.length; r++) {
      if (r > 0) holeIdx.push(flat.length / 2);
      const p = ringPts[r];
      for (let i2 = 0; i2 < p.length; i2 += 2) flat.push(p[i2], p[i2 + 1]);
    }
    let idx = earcut_default(flat, holeIdx, 2);
    if (!idx.length) continue;
    ({ flat, idx } = splitPinchVertices(flat, idx));
    const n = flat.length / 2;
    const bot = [], top = [];
    for (let i2 = 0; i2 < n; i2++) {
      bot.push(addV(flat[2 * i2], flat[2 * i2 + 1], z0));
      top.push(addV(flat[2 * i2], flat[2 * i2 + 1], z1));
    }
    for (let i2 = 0; i2 < idx.length; i2 += 3) {
      const a = idx[i2], b = idx[i2 + 1], c = idx[i2 + 2];
      addT(top[a], top[b], top[c]);
      addT(bot[a], bot[c], bot[b]);
    }
    const seen = /* @__PURE__ */ new Map();
    for (let i2 = 0; i2 < idx.length; i2 += 3) {
      const t = [idx[i2], idx[i2 + 1], idx[i2 + 2]];
      for (let k = 0; k < 3; k++) {
        const a = t[k], b = t[(k + 1) % 3];
        const key = a < b ? a + ":" + b : b + ":" + a;
        const e = seen.get(key);
        if (e) e.n++;
        else seen.set(key, { a, b, n: 1 });
      }
    }
    for (const e of seen.values()) {
      if (e.n !== 1) continue;
      const a = e.a, b = e.b;
      addT(top[b], top[a], bot[a]);
      addT(top[b], bot[a], bot[b]);
    }
  }
  return { verts, tris };
}
function ringsBBox(rings) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rings) for (let i2 = 0; i2 < r.length; i2 += 2) {
    if (r[i2] < x0) x0 = r[i2];
    if (r[i2] > x1) x1 = r[i2];
    if (r[i2 + 1] < y0) y0 = r[i2 + 1];
    if (r[i2 + 1] > y1) y1 = r[i2 + 1];
  }
  if (!isFinite(x0)) return null;
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
function transformRings(rings, s, dx, dy) {
  return rings.map((r) => {
    const o = new Array(r.length);
    for (let i2 = 0; i2 < r.length; i2 += 2) {
      o[i2] = r[i2] * s + dx;
      o[i2 + 1] = r[i2 + 1] * s + dy;
    }
    return o;
  });
}

// app/lib/layout.js
var TAU = Math.PI * 2;
function circle(cx, cy, r, n = 28) {
  const p = [];
  for (let i2 = 0; i2 < n; i2++) {
    const t = i2 / n * TAU;
    p.push(cx + r * Math.cos(t), cy + r * Math.sin(t));
  }
  return p;
}
function capsule(cx, cy, len, h, n = 14) {
  const r = h / 2, a = Math.max(0, len / 2 - r), p = [];
  for (let i2 = 0; i2 <= n; i2++) {
    const t = -Math.PI / 2 + i2 / n * Math.PI;
    p.push(cx + a + r * Math.cos(t), cy + r * Math.sin(t));
  }
  for (let i2 = 0; i2 <= n; i2++) {
    const t = Math.PI / 2 + i2 / n * Math.PI;
    p.push(cx - a + r * Math.cos(t), cy + r * Math.sin(t));
  }
  return p;
}
var MARKERS = {
  none: { label: "none", dots: 0 },
  tap1: { label: "single press", dots: 1 },
  tap2: { label: "double press", dots: 2 },
  tap3: { label: "triple press", dots: 3 },
  hold: { label: "long press", dots: 0, bar: true }
};
function markerRings(kind, s) {
  const r = s * 0.5, gap = s * 1.5;
  if (kind === "hold") return [capsule(0, 0, s * 3.4, s * 0.95)];
  const n = MARKERS[kind] ? MARKERS[kind].dots : 0;
  if (!n) return [];
  const out = [];
  const x0 = -(n - 1) * gap / 2;
  for (let i2 = 0; i2 < n; i2++) out.push(circle(x0 + i2 * gap, 0, r));
  return out;
}
function markerWidth(kind, s) {
  if (kind === "hold") return s * 3.4;
  const n = MARKERS[kind] ? MARKERS[kind].dots : 0;
  return n ? (n - 1) * s * 1.5 + s : 0;
}
function composeButton(spec) {
  const { rows, iconSize, rowGap, offsetY, offsetX, markerSize, markerGap, outerSide } = spec;
  const align = spec.align || "bottom";
  const faceH = spec.faceH || 85.2;
  const edge = spec.margin == null ? 4 : spec.margin;
  const markerFil = spec.markerFilament || 0;
  const groups = [];
  const warnings = [];
  if (!rows.length || !rows.some((r) => r.icon || r.marker && r.marker !== "none"))
    return { groups, warnings };
  const n = rows.length;
  let iconS = iconSize, gapS = rowGap, markS = markerSize, gapM = markerGap;
  if (spec.autofit !== false) {
    const room = faceH - 2 * edge;
    const needed = (n - 1) * rowGap + iconSize;
    if (needed > room && needed > 0) {
      const k = Math.max(0.3, room / needed);
      iconS *= k;
      gapS *= k;
      markS *= k;
      gapM *= k;
    }
  }
  const mW = Math.max(0, ...rows.map((r) => markerWidth(r.marker, markS)));
  const colW = mW > 0 ? mW + gapM + iconS : iconS;
  const mCenter = outerSide * (colW / 2 - mW / 2);
  const iCenter = -outerSide * (colW / 2 - iconS / 2);
  const totalH = (n - 1) * gapS;
  const half = iconS / 2;
  let baseY = 0;
  if (align === "bottom") baseY = -(faceH / 2 - edge) + totalH / 2 + half;
  else if (align === "top") baseY = faceH / 2 - edge - totalH / 2 - half;
  const originY = baseY + offsetY + (spec.zoneCY || 0);
  rows.forEach((row, i2) => {
    const y = originY + totalH / 2 - i2 * rowGap;
    const fil = row.filament || 2;
    if (row.icon && row.icon.rings && row.icon.rings.length) {
      const bb = ringsBBox(row.icon.rings);
      if (bb && bb.w > 0 && bb.h > 0) {
        const s = iconS / Math.max(bb.w, bb.h);
        const flipped = row.icon.rings.map((r) => {
          const o = new Array(r.length);
          for (let k = 0; k < r.length; k += 2) {
            o[k] = r[k];
            o[k + 1] = -r[k + 1];
          }
          return o;
        });
        const fb = ringsBBox(flipped);
        const placed = transformRings(
          flipped,
          s,
          iCenter + offsetX - (fb.x0 + fb.w / 2) * s,
          y - (fb.y0 + fb.h / 2) * s
        );
        groups.push({ rings: placed, polys: groupRings(placed), filament: fil });
        if (Math.min(bb.w, bb.h) * s < 1) warnings.push("One icon is very narrow - details below ~0.8 mm will not print well.");
      }
    }
    if (row.marker && row.marker !== "none") {
      const mr = markerRings(row.marker, markS).map((r) => {
        const o = new Array(r.length);
        for (let k = 0; k < r.length; k += 2) {
          o[k] = r[k] + mCenter + offsetX;
          o[k + 1] = r[k + 1] + y;
        }
        return o;
      });
      if (mr.length) groups.push({ rings: mr, polys: groupRings(mr), filament: markerFil || fil });
    }
  });
  return { groups, warnings: [...new Set(warnings)] };
}
function polysFor(groups, filament) {
  const out = [];
  for (const g of groups) if (g.filament === filament) out.push(...g.polys);
  return out;
}
function usedFilaments(groups) {
  return [...new Set(groups.map((g) => g.filament))].sort((a, b) => a - b);
}
function checkBounds(groups, btnW, btnH, margin) {
  const all = groups.flatMap((g) => g.rings);
  const bb = ringsBBox(all);
  if (!bb) return null;
  const hx = btnW / 2 - margin, hy = btnH / 2 - margin;
  if (bb.x0 < -hx || bb.x1 > hx || bb.y0 < -hy || bb.y1 > hy) return bb;
  return null;
}

// app/src/icons-data.js
var CURATED = { "mdiLightbulb": "M12,2A7,7 0 0,0 5,9C5,11.38 6.19,13.47 8,14.74V17A1,1 0 0,0 9,18H15A1,1 0 0,0 16,17V14.74C17.81,13.47 19,11.38 19,9A7,7 0 0,0 12,2M9,21A1,1 0 0,0 10,22H14A1,1 0 0,0 15,21V20H9V21Z", "mdiLightbulbOutline": "M12,2A7,7 0 0,1 19,9C19,11.38 17.81,13.47 16,14.74V17A1,1 0 0,1 15,18H9A1,1 0 0,1 8,17V14.74C6.19,13.47 5,11.38 5,9A7,7 0 0,1 12,2M9,21V20H15V21A1,1 0 0,1 14,22H10A1,1 0 0,1 9,21M12,4A5,5 0 0,0 7,9C7,11.05 8.23,12.81 10,13.58V16H14V13.58C15.77,12.81 17,11.05 17,9A5,5 0 0,0 12,4Z", "mdiLightbulbOn": "M12,6A6,6 0 0,1 18,12C18,14.22 16.79,16.16 15,17.2V19A1,1 0 0,1 14,20H10A1,1 0 0,1 9,19V17.2C7.21,16.16 6,14.22 6,12A6,6 0 0,1 12,6M14,21V22A1,1 0 0,1 13,23H11A1,1 0 0,1 10,22V21H14M20,11H23V13H20V11M1,11H4V13H1V11M13,1V4H11V1H13M4.92,3.5L7.05,5.64L5.63,7.05L3.5,4.93L4.92,3.5M16.95,5.63L19.07,3.5L20.5,4.93L18.37,7.05L16.95,5.63Z", "mdiLightbulbOnOutline": "M20,11H23V13H20V11M1,11H4V13H1V11M13,1V4H11V1H13M4.92,3.5L7.05,5.64L5.63,7.05L3.5,4.93L4.92,3.5M16.95,5.63L19.07,3.5L20.5,4.93L18.37,7.05L16.95,5.63M12,6A6,6 0 0,1 18,12C18,14.22 16.79,16.16 15,17.2V19A1,1 0 0,1 14,20H10A1,1 0 0,1 9,19V17.2C7.21,16.16 6,14.22 6,12A6,6 0 0,1 12,6M14,21V22A1,1 0 0,1 13,23H11A1,1 0 0,1 10,22V21H14M11,18H13V15.87C14.73,15.43 16,13.86 16,12A4,4 0 0,0 12,8A4,4 0 0,0 8,12C8,13.86 9.27,15.43 11,15.87V18Z", "mdiLightbulbOff": "M12,2C9.76,2 7.78,3.05 6.5,4.68L16.31,14.5C17.94,13.21 19,11.24 19,9A7,7 0 0,0 12,2M3.28,4L2,5.27L5.04,8.3C5,8.53 5,8.76 5,9C5,11.38 6.19,13.47 8,14.74V17A1,1 0 0,0 9,18H14.73L18.73,22L20,20.72L3.28,4M9,20V21A1,1 0 0,0 10,22H14A1,1 0 0,0 15,21V20H9Z", "mdiLightbulbOffOutline": "M12,2C9.76,2 7.78,3.05 6.5,4.68L7.93,6.11C8.84,4.84 10.32,4 12,4A5,5 0 0,1 17,9C17,10.68 16.16,12.16 14.89,13.06L16.31,14.5C17.94,13.21 19,11.24 19,9A7,7 0 0,0 12,2M3.28,4L2,5.27L5.04,8.3C5,8.53 5,8.76 5,9C5,11.38 6.19,13.47 8,14.74V17A1,1 0 0,0 9,18H14.73L18.73,22L20,20.72L3.28,4M7.23,10.5L12.73,16H10V13.58C8.68,13 7.66,11.88 7.23,10.5M9,20V21A1,1 0 0,0 10,22H14A1,1 0 0,0 15,21V20H9Z", "mdiLightbulbGroup": "M15 14V16A1 1 0 0 1 14 17H10A1 1 0 0 1 9 16V14A5 5 0 1 1 15 14M14 18H10V19A1 1 0 0 0 11 20H13A1 1 0 0 0 14 19M7 19V18H5V19A1 1 0 0 0 6 20H7.17A2.93 2.93 0 0 1 7 19M5 10A6.79 6.79 0 0 1 5.68 7A4 4 0 0 0 4 14.45V16A1 1 0 0 0 5 17H7V14.88A6.92 6.92 0 0 1 5 10M17 18V19A2.93 2.93 0 0 1 16.83 20H18A1 1 0 0 0 19 19V18M18.32 7A6.79 6.79 0 0 1 19 10A6.92 6.92 0 0 1 17 14.88V17H19A1 1 0 0 0 20 16V14.45A4 4 0 0 0 18.32 7Z", "mdiCeilingLight": "M8,9H11V4H13V9H16L20,17H4L8,9M14,18A2,2 0 0,1 12,20A2,2 0 0,1 10,18H14Z", "mdiFloorLamp": "M15,2L17,9H7L9,2M11,10H13V20H16V22H8V20H11V10Z", "mdiDeskLamp": "M10.85,2L9.18,4.5L10.32,5.25L7.14,10C7.1,10 7.05,10 7,10A2,2 0 0,0 5,12C5,12.94 5.66,13.75 6.58,13.95L10.62,20H7V22H17V20H13L8.53,13.28C8.83,12.92 9,12.47 9,12C9,11.7 8.93,11.4 8.8,11.13L12,6.37C11.78,8.05 12.75,9.89 14.45,11L18.89,4.37C17.2,3.24 15.12,3.04 13.65,3.87L10.85,2M18.33,7L16.67,9.5C17.35,9.95 18.29,9.77 18.75,9.08C19.21,8.39 19,7.46 18.33,7Z", "mdiLedStrip": "M2.81,8.46L14.83,20.5L15.54,19.78L16.95,21.19L18.36,19.78L16.95,18.36L18.36,16.95L19.78,18.36L21.19,16.95L19.78,15.54L20.5,14.83L8.46,2.81L2.81,8.46M5.64,8.46L8.46,5.64L17.66,14.83L14.83,17.66L5.64,8.46M7.05,8.46L8.46,9.88L9.88,8.46L8.46,7.05L7.05,8.46M9.17,10.59L10.59,12L12,10.59L10.59,9.17L9.17,10.59M11.29,12.71L12.71,14.12L14.12,12.71L12.71,11.29L11.29,12.71M13.41,14.83L14.83,16.24L16.24,14.83L14.83,13.41L13.41,14.83Z", "mdiLedStripVariant": "M2.95 3L2 6.91L19.34 11.25L20.29 7.34L2.95 3M6.09 6.89L4.16 6.41L4.64 4.46L6.57 4.94L6.09 6.89M9.94 7.86L8 7.38L8.5 5.42L10.42 5.91L9.94 7.86M13.8 8.82L11.87 8.34L12.35 6.39L14.27 6.87L13.8 8.82M17.65 9.79L15.72 9.31L16.2 7.35L18.13 7.84L17.65 9.79M4.66 12.75L3.71 16.66L21.05 21L22 17.1L4.66 12.75M7.8 16.65L5.88 16.16L6.35 14.21L8.28 14.69L7.8 16.65M11.65 17.61L9.73 17.13L10.2 15.18L12.13 15.66L11.65 17.61M15.5 18.58L13.58 18.09L14.06 16.14L16 16.62L15.5 18.58M19.36 19.54L17.43 19.06L17.91 17.11L19.84 17.59L19.36 19.54M6.25 12.11L11 10.2L17.75 11.89L13 13.8L6.25 12.11Z", "mdiLightSwitch": "M8 6V18H16V6H8M14 10H10V8H14V10M19.4 1.6C19 1.2 18.5 1 18 1H6C5.5 1 5 1.2 4.6 1.6C4.2 2 4 2.5 4 3V21C4 21.5 4.2 22 4.6 22.4C5 22.8 5.5 23 6 23H18C18.5 23 19 22.8 19.4 22.4C19.8 22 20 21.5 20 21V3C20 2.5 19.8 2 19.4 1.6M18 21H6V3H18V21Z", "mdiTrackLight": "M6,1V3H9V6.4L4.11,4.38L1.43,10.84L6.97,13.14L11.94,16.82L13.79,17.59L17.62,8.35L15.77,7.58L11,6.87V3H14V1H6M21.81,6.29L19.5,7.25L20.26,9.1L22.57,8.14L21.81,6.29M19.78,13.57L19,15.42L21.79,16.57L22.55,14.72L19.78,13.57M16.19,18.93L14.34,19.69L15.3,22L17.15,21.23L16.19,18.93Z", "mdiWallSconce": "M11,4L7,13H19L15,4H11M4,14V22H6V19H14V14H12V17H6V14H4Z", "mdiChandelier": "M15 13.1C15 14.76 13.66 16.1 12 16.1S9 14.76 9 13.1 10.34 10.1 12 10.1 15 11.44 15 13.1M9 2V3C9 4.11 9.9 5 11 5V9.1C11.32 9.04 11.66 9 12 9S12.68 9.04 13 9.1V5C14.11 5 15 4.11 15 3V2H9M4 11.1C2.34 11.1 1 12.44 1 14.1S2.34 17.1 4 17.1 7 15.76 7 14.1 5.66 11.1 4 11.1M20 11.1C18.34 11.1 17 12.44 17 14.1S18.34 17.1 20 17.1 23 15.76 23 14.1 21.66 11.1 20 11.1M20 18.1C19.32 18.1 18.67 17.96 18.08 17.71C17.6 17.95 17.07 18.1 16.5 18.1C15.39 18.1 14.41 17.57 13.77 16.77C13.22 17 12.63 17.1 12 17.1S10.78 17 10.23 16.77C9.59 17.57 8.61 18.1 7.5 18.1C6.93 18.1 6.4 17.95 5.92 17.71C5.33 17.96 4.68 18.1 4 18.1C3.73 18.1 3.46 18.06 3.2 18C4.21 19.29 5.76 20.1 7.5 20.1C8.83 20.1 10.05 19.63 11 18.84V21.1C11 21.65 11.45 22.1 12 22.1C12.55 22.1 13 21.65 13 21.1V18.84C13.95 19.63 15.17 20.1 16.5 20.1C18.24 20.1 19.79 19.29 20.8 18C20.54 18.06 20.27 18.1 20 18.1Z", "mdiStringLights": "M22.56 11.39C22.36 10.59 21.82 9.85 21.05 9.44L20.63 7.74C21.11 7.58 21.57 7.41 22 7.23V5C20 6.07 16.53 7.03 12 7.03S4 6.07 2 5V7.23C2.43 7.41 2.89 7.58 3.37 7.74L2.95 9.44C2.18 9.85 1.64 10.59 1.44 11.39C.905 13.57 .385 17.31 2.92 17.93C4 18.2 6 17.89 7.27 12.82C7.46 12 7.33 11.12 6.84 10.39L7.26 8.67C8.14 8.81 9.05 8.9 10 8.96V10.74C9.35 11.33 9 12.17 9 13C9 15.24 9.39 19 12 19C13.12 19 15 18.22 15 13C15 12.17 14.65 11.33 14 10.74V8.96C14.95 8.9 15.86 8.81 16.74 8.67L17.16 10.39C16.67 11.12 16.54 12 16.73 12.82C18 17.89 20 18.2 21.08 17.93C23.61 17.31 23.09 13.57 22.56 11.39M5.81 12.47C5.81 12.47 4.74 16.84 3.28 16.5C1.82 16.12 2.9 11.75 2.9 11.75S3.26 10.29 4.71 10.65 5.81 12.47 5.81 12.47M12 17.5C10.5 17.5 10.5 13 10.5 13S10.5 11.5 12 11.5 13.5 13 13.5 13 13.5 17.5 12 17.5M20.72 16.5C19.27 16.84 18.19 12.47 18.19 12.47S17.83 11 19.29 10.65 21.1 11.75 21.1 11.75 22.18 16.12 20.72 16.5Z", "mdiSpotlight": "M2,6L7.09,8.55C6.4,9.5 6,10.71 6,12C6,13.29 6.4,14.5 7.09,15.45L2,18V6M6,3H18L15.45,7.09C14.5,6.4 13.29,6 12,6C10.71,6 9.5,6.4 8.55,7.09L6,3M22,6V18L16.91,15.45C17.6,14.5 18,13.29 18,12C18,10.71 17.6,9.5 16.91,8.55L22,6M18,21H6L8.55,16.91C9.5,17.6 10.71,18 12,18C13.29,18 14.5,17.6 15.45,16.91L18,21M12,8A4,4 0 0,1 16,12A4,4 0 0,1 12,16A4,4 0 0,1 8,12A4,4 0 0,1 12,8M12,10A2,2 0 0,0 10,12A2,2 0 0,0 12,14A2,2 0 0,0 14,12A2,2 0 0,0 12,10Z", "mdiOutdoorLamp": "M15 22H13C11.9 22 11 21.1 11 20V15H17V20C17 21.1 16.1 22 15 22M7 14H21L15 9.71V6C15 4.39 13.94 2 11 2S7 4.39 7 6C7 6.45 6.81 7 6 7H5V3H3V12H5V9H6C8.2 9 9 7.21 9 6C9 5.67 9.1 4 11 4C12.83 4 13 5.54 13 6V9.71L7 14Z", "mdiBrightness5": "M12,18A6,6 0 0,1 6,12A6,6 0 0,1 12,6A6,6 0 0,1 18,12A6,6 0 0,1 12,18M20,15.31L23.31,12L20,8.69V4H15.31L12,0.69L8.69,4H4V8.69L0.69,12L4,15.31V20H8.69L12,23.31L15.31,20H20V15.31Z", "mdiBrightness6": "M12,18V6A6,6 0 0,1 18,12A6,6 0 0,1 12,18M20,15.31L23.31,12L20,8.69V4H15.31L12,0.69L8.69,4H4V8.69L0.69,12L4,15.31V20H8.69L12,23.31L15.31,20H20V15.31Z", "mdiBrightness7": "M12,8A4,4 0 0,0 8,12A4,4 0 0,0 12,16A4,4 0 0,0 16,12A4,4 0 0,0 12,8M12,18A6,6 0 0,1 6,12A6,6 0 0,1 12,6A6,6 0 0,1 18,12A6,6 0 0,1 12,18M20,8.69V4H15.31L12,0.69L8.69,4H4V8.69L0.69,12L4,15.31V20H8.69L12,23.31L15.31,20H20V15.31L23.31,12L20,8.69Z", "mdiBrightnessPercent": "M20.04,8.71V4H15.34L12,0.69L8.71,4H4V8.71L0.69,12L4,15.34V20.04H8.71L12,23.35L15.34,20.04H20.04V15.34L23.35,12L20.04,8.71M8.83,7.05C9.81,7.05 10.6,7.84 10.6,8.83A1.77,1.77 0 0,1 8.83,10.6C7.84,10.6 7.05,9.81 7.05,8.83C7.05,7.84 7.84,7.05 8.83,7.05M15.22,17C14.24,17 13.45,16.2 13.45,15.22A1.77,1.77 0 0,1 15.22,13.45C16.2,13.45 17,14.24 17,15.22A1.78,1.78 0 0,1 15.22,17M8.5,17.03L7,15.53L15.53,7L17.03,8.5L8.5,17.03Z", "mdiWhiteBalanceSunny": "M3.55 19.09L4.96 20.5L6.76 18.71L5.34 17.29M12 6C8.69 6 6 8.69 6 12S8.69 18 12 18 18 15.31 18 12C18 8.68 15.31 6 12 6M20 13H23V11H20M17.24 18.71L19.04 20.5L20.45 19.09L18.66 17.29M20.45 5L19.04 3.6L17.24 5.39L18.66 6.81M13 1H11V4H13M6.76 5.39L4.96 3.6L3.55 5L5.34 6.81L6.76 5.39M1 13H4V11H1M13 20H11V23H13", "mdiWeatherNight": "M17.75,4.09L15.22,6.03L16.13,9.09L13.5,7.28L10.87,9.09L11.78,6.03L9.25,4.09L12.44,4L13.5,1L14.56,4L17.75,4.09M21.25,11L19.61,12.25L20.2,14.23L18.5,13.06L16.8,14.23L17.39,12.25L15.75,11L17.81,10.95L18.5,9L19.19,10.95L21.25,11M18.97,15.95C19.8,15.87 20.69,17.05 20.16,17.8C19.84,18.25 19.5,18.67 19.08,19.07C15.17,23 8.84,23 4.94,19.07C1.03,15.17 1.03,8.83 4.94,4.93C5.34,4.53 5.76,4.17 6.21,3.85C6.96,3.32 8.14,4.21 8.06,5.04C7.79,7.9 8.75,10.87 10.95,13.06C13.14,15.26 16.1,16.22 18.97,15.95M17.33,17.97C14.5,17.81 11.7,16.64 9.53,14.5C7.36,12.31 6.2,9.5 6.04,6.68C3.23,9.82 3.34,14.64 6.35,17.66C9.37,20.67 14.19,20.78 17.33,17.97Z", "mdiPalette": "M17.5,12A1.5,1.5 0 0,1 16,10.5A1.5,1.5 0 0,1 17.5,9A1.5,1.5 0 0,1 19,10.5A1.5,1.5 0 0,1 17.5,12M14.5,8A1.5,1.5 0 0,1 13,6.5A1.5,1.5 0 0,1 14.5,5A1.5,1.5 0 0,1 16,6.5A1.5,1.5 0 0,1 14.5,8M9.5,8A1.5,1.5 0 0,1 8,6.5A1.5,1.5 0 0,1 9.5,5A1.5,1.5 0 0,1 11,6.5A1.5,1.5 0 0,1 9.5,8M6.5,12A1.5,1.5 0 0,1 5,10.5A1.5,1.5 0 0,1 6.5,9A1.5,1.5 0 0,1 8,10.5A1.5,1.5 0 0,1 6.5,12M12,3A9,9 0 0,0 3,12A9,9 0 0,0 12,21A1.5,1.5 0 0,0 13.5,19.5C13.5,19.11 13.35,18.76 13.11,18.5C12.88,18.23 12.73,17.88 12.73,17.5A1.5,1.5 0 0,1 14.23,16H16A5,5 0 0,0 21,11C21,6.58 16.97,3 12,3Z", "mdiInvertColors": "M12,19.58V19.58C10.4,19.58 8.89,18.96 7.76,17.83C6.62,16.69 6,15.19 6,13.58C6,12 6.62,10.47 7.76,9.34L12,5.1M17.66,7.93L12,2.27V2.27L6.34,7.93C3.22,11.05 3.22,16.12 6.34,19.24C7.9,20.8 9.95,21.58 12,21.58C14.05,21.58 16.1,20.8 17.66,19.24C20.78,16.12 20.78,11.05 17.66,7.93Z", "mdiCandle": "M12.5,2C10.84,2 9.5,5.34 9.5,7A3,3 0 0,0 12.5,10A3,3 0 0,0 15.5,7C15.5,5.34 14.16,2 12.5,2M12.5,6.5A1,1 0 0,1 13.5,7.5A1,1 0 0,1 12.5,8.5A1,1 0 0,1 11.5,7.5A1,1 0 0,1 12.5,6.5M10,11A1,1 0 0,0 9,12V20H7A1,1 0 0,1 6,19V18A1,1 0 0,0 5,17A1,1 0 0,0 4,18V19A3,3 0 0,0 7,22H19A1,1 0 0,0 20,21A1,1 0 0,0 19,20H16V12A1,1 0 0,0 15,11H10Z", "mdiPower": "M16.56,5.44L15.11,6.89C16.84,7.94 18,9.83 18,12A6,6 0 0,1 12,18A6,6 0 0,1 6,12C6,9.83 7.16,7.94 8.88,6.88L7.44,5.44C5.36,6.88 4,9.28 4,12A8,8 0 0,0 12,20A8,8 0 0,0 20,12C20,9.28 18.64,6.88 16.56,5.44M13,3H11V13H13", "mdiPowerOn": "M11,3H13V21H11V3Z", "mdiPowerOff": "M12,3A9,9 0 0,0 3,12A9,9 0 0,0 12,21A9,9 0 0,0 21,12A9,9 0 0,0 12,3M12,19A7,7 0 0,1 5,12A7,7 0 0,1 12,5A7,7 0 0,1 19,12A7,7 0 0,1 12,19Z", "mdiPowerStandby": "M13,3H11V13H13V3M17.83,5.17L16.41,6.59C18.05,7.91 19,9.9 19,12A7,7 0 0,1 12,19C8.14,19 5,15.88 5,12C5,9.91 5.95,7.91 7.58,6.58L6.17,5.17C2.38,8.39 1.92,14.07 5.14,17.86C8.36,21.64 14.04,22.1 17.83,18.88C19.85,17.17 21,14.65 21,12C21,9.37 19.84,6.87 17.83,5.17Z", "mdiPowerCycle": "M12,3A9,9 0 0,0 3,12A9,9 0 0,0 12,21A9,9 0 0,0 21,12A9,9 0 0,0 12,3M12,19A7,7 0 0,1 5,12A7,7 0 0,1 12,5A7,7 0 0,1 19,12A7,7 0 0,1 12,19M13,17H11V7H13V17Z", "mdiPowerPlug": "M16,7V3H14V7H10V3H8V7H8C7,7 6,8 6,9V14.5L9.5,18V21H14.5V18L18,14.5V9C18,8 17,7 16,7Z", "mdiPowerPlugOff": "M20.84 22.73L15.31 17.2L14.5 18V21H9.5V18L6 14.5V9C6 8.7 6.1 8.41 6.25 8.14L1.11 3L2.39 1.73L22.11 21.46L20.84 22.73M18 14.5V9C18 8 17 7 16 7V3H14V7H10.2L17.85 14.65L18 14.5M10 3H8V4.8L10 6.8V3Z", "mdiToggleSwitch": "M17,7H7A5,5 0 0,0 2,12A5,5 0 0,0 7,17H17A5,5 0 0,0 22,12A5,5 0 0,0 17,7M17,15A3,3 0 0,1 14,12A3,3 0 0,1 17,9A3,3 0 0,1 20,12A3,3 0 0,1 17,15Z", "mdiToggleSwitchOff": "M17,7H7A5,5 0 0,0 2,12A5,5 0 0,0 7,17H17A5,5 0 0,0 22,12A5,5 0 0,0 17,7M7,15A3,3 0 0,1 4,12A3,3 0 0,1 7,9A3,3 0 0,1 10,12A3,3 0 0,1 7,15Z", "mdiPlay": "M8,5.14V19.14L19,12.14L8,5.14Z", "mdiPause": "M14,19H18V5H14M6,19H10V5H6V19Z", "mdiStop": "M18,18H6V6H18V18Z", "mdiPlayPause": "M3,5V19L11,12M13,19H16V5H13M18,5V19H21V5", "mdiSkipNext": "M16,18H18V6H16M6,18L14.5,12L6,6V18Z", "mdiSkipPrevious": "M6,18V6H8V18H6M9.5,12L18,6V18L9.5,12Z", "mdiVolumeHigh": "M14,3.23V5.29C16.89,6.15 19,8.83 19,12C19,15.17 16.89,17.84 14,18.7V20.77C18,19.86 21,16.28 21,12C21,7.72 18,4.14 14,3.23M16.5,12C16.5,10.23 15.5,8.71 14,7.97V16C15.5,15.29 16.5,13.76 16.5,12M3,9V15H7L12,20V4L7,9H3Z", "mdiVolumeMedium": "M5,9V15H9L14,20V4L9,9M18.5,12C18.5,10.23 17.5,8.71 16,7.97V16C17.5,15.29 18.5,13.76 18.5,12Z", "mdiVolumeOff": "M12,4L9.91,6.09L12,8.18M4.27,3L3,4.27L7.73,9H3V15H7L12,20V13.27L16.25,17.53C15.58,18.04 14.83,18.46 14,18.7V20.77C15.38,20.45 16.63,19.82 17.68,18.96L19.73,21L21,19.73L12,10.73M19,12C19,12.94 18.8,13.82 18.46,14.64L19.97,16.15C20.62,14.91 21,13.5 21,12C21,7.72 18,4.14 14,3.23V5.29C16.89,6.15 19,8.83 19,12M16.5,12C16.5,10.23 15.5,8.71 14,7.97V10.18L16.45,12.63C16.5,12.43 16.5,12.21 16.5,12Z", "mdiVolumePlus": "M3,9H7L12,4V20L7,15H3V9M14,11H17V8H19V11H22V13H19V16H17V13H14V11Z", "mdiVolumeMinus": "M3,9H7L12,4V20L7,15H3V9M14,11H22V13H14V11Z", "mdiPlus": "M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z", "mdiMinus": "M19,13H5V11H19V13Z", "mdiChevronUp": "M7.41,15.41L12,10.83L16.59,15.41L18,14L12,8L6,14L7.41,15.41Z", "mdiChevronDown": "M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z", "mdiChevronDoubleUp": "M7.41,18.41L6,17L12,11L18,17L16.59,18.41L12,13.83L7.41,18.41M7.41,12.41L6,11L12,5L18,11L16.59,12.41L12,7.83L7.41,12.41Z", "mdiChevronDoubleDown": "M16.59,5.59L18,7L12,13L6,7L7.41,5.59L12,10.17L16.59,5.59M16.59,11.59L18,13L12,19L6,13L7.41,11.59L12,16.17L16.59,11.59Z", "mdiArrowUp": "M13,20H11V8L5.5,13.5L4.08,12.08L12,4.16L19.92,12.08L18.5,13.5L13,8V20Z", "mdiArrowDown": "M11,4H13V16L18.5,10.5L19.92,11.92L12,19.84L4.08,11.92L5.5,10.5L11,16V4Z", "mdiArrowUpBold": "M15,20H9V12H4.16L12,4.16L19.84,12H15V20Z", "mdiArrowDownBold": "M9,4H15V12H19.84L12,19.84L4.16,12H9V4Z", "mdiRestart": "M12,4C14.1,4 16.1,4.8 17.6,6.3C20.7,9.4 20.7,14.5 17.6,17.6C15.8,19.5 13.3,20.2 10.9,19.9L11.4,17.9C13.1,18.1 14.9,17.5 16.2,16.2C18.5,13.9 18.5,10.1 16.2,7.7C15.1,6.6 13.5,6 12,6V10.6L7,5.6L12,0.6V4M6.3,17.6C3.7,15 3.3,11 5.1,7.9L6.6,9.4C5.5,11.6 5.9,14.4 7.8,16.2C8.3,16.7 8.9,17.1 9.6,17.4L9,19.4C8,19 7.1,18.4 6.3,17.6Z", "mdiRefresh": "M17.65,6.35C16.2,4.9 14.21,4 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20C15.73,20 18.84,17.45 19.73,14H17.65C16.83,16.33 14.61,18 12,18A6,6 0 0,1 6,12A6,6 0 0,1 12,6C13.66,6 15.14,6.69 16.22,7.78L13,11H20V4L17.65,6.35Z", "mdiCircleOutline": "M12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4A8,8 0 0,1 20,12A8,8 0 0,1 12,20M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2Z", "mdiCircle": "M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2Z", "mdiCheck": "M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z", "mdiClose": "M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z", "mdiDotsHorizontal": "M16,12A2,2 0 0,1 18,10A2,2 0 0,1 20,12A2,2 0 0,1 18,14A2,2 0 0,1 16,12M10,12A2,2 0 0,1 12,10A2,2 0 0,1 14,12A2,2 0 0,1 12,14A2,2 0 0,1 10,12M4,12A2,2 0 0,1 6,10A2,2 0 0,1 8,12A2,2 0 0,1 6,14A2,2 0 0,1 4,12Z", "mdiTuneVertical": "M7 3H5V9H7V3M19 3H17V13H19V3M3 13H5V21H7V13H9V11H3V13M15 7H13V3H11V7H9V9H15V7M11 21H13V11H11V21M15 15V17H17V21H19V17H21V15H15Z", "mdiGestureTap": "M10,9A1,1 0 0,1 11,8A1,1 0 0,1 12,9V13.47L13.21,13.6L18.15,15.79C18.68,16.03 19,16.56 19,17.14V21.5C18.97,22.32 18.32,22.97 17.5,23H11C10.62,23 10.26,22.85 10,22.57L5.1,18.37L5.84,17.6C6.03,17.39 6.3,17.28 6.58,17.28H6.8L10,19V9M11,5A4,4 0 0,1 15,9C15,10.5 14.2,11.77 13,12.46V11.24C13.61,10.69 14,9.89 14,9A3,3 0 0,0 11,6A3,3 0 0,0 8,9C8,9.89 8.39,10.69 9,11.24V12.46C7.8,11.77 7,10.5 7,9A4,4 0 0,1 11,5Z", "mdiGestureDoubleTap": "M10,9A1,1 0 0,1 11,8A1,1 0 0,1 12,9V13.47L13.21,13.6L18.15,15.79C18.68,16.03 19,16.56 19,17.14V21.5C18.97,22.32 18.32,22.97 17.5,23H11C10.62,23 10.26,22.85 10,22.57L5.1,18.37L5.84,17.6C6.03,17.39 6.3,17.28 6.58,17.28H6.8L10,19V9M11,5A4,4 0 0,1 15,9C15,10.5 14.2,11.77 13,12.46V11.24C13.61,10.69 14,9.89 14,9A3,3 0 0,0 11,6A3,3 0 0,0 8,9C8,9.89 8.39,10.69 9,11.24V12.46C7.8,11.77 7,10.5 7,9A4,4 0 0,1 11,5M11,3A6,6 0 0,1 17,9C17,10.7 16.29,12.23 15.16,13.33L14.16,12.88C15.28,11.96 16,10.56 16,9A5,5 0 0,0 11,4A5,5 0 0,0 6,9C6,11.05 7.23,12.81 9,13.58V14.66C6.67,13.83 5,11.61 5,9A6,6 0 0,1 11,3Z", "mdiGestureTapHold": "M10,9A1,1 0 0,1 11,8A1,1 0 0,1 12,9V13.47L13.21,13.6L18.15,15.79C18.68,16.03 19,16.56 19,17.14V21.5C18.97,22.32 18.32,22.97 17.5,23H11C10.62,23 10.26,22.85 10,22.57L5.1,18.37L5.84,17.6C6.03,17.39 6.3,17.28 6.58,17.28H6.8L10,19V9M9,12.44V9A2,2 0 0,1 11,7A2,2 0 0,1 13,9V12.44C14.19,11.75 15,10.47 15,9A4,4 0 0,0 11,5A4,4 0 0,0 7,9C7,10.47 7.81,11.75 9,12.44Z", "mdiSofa": "M12.5 7C12.5 5.89 13.39 5 14.5 5H18C19.1 5 20 5.9 20 7V9.16C18.84 9.57 18 10.67 18 11.97V14H12.5V7M6 11.96V14H11.5V7C11.5 5.89 10.61 5 9.5 5H6C4.9 5 4 5.9 4 7V9.15C5.16 9.56 6 10.67 6 11.96M20.66 10.03C19.68 10.19 19 11.12 19 12.12V15H5V12C5 10.9 4.11 10 3 10S1 10.9 1 12V17C1 18.1 1.9 19 3 19V21H5V19H19V21H21V19C22.1 19 23 18.1 23 17V12C23 10.79 21.91 9.82 20.66 10.03Z", "mdiSofaOutline": "M21 9V7C21 5.35 19.65 4 18 4H14C13.23 4 12.53 4.3 12 4.78C11.47 4.3 10.77 4 10 4H6C4.35 4 3 5.35 3 7V9C1.35 9 0 10.35 0 12V17C0 18.65 1.35 20 3 20V22H5V20H19V22H21V20C22.65 20 24 18.65 24 17V12C24 10.35 22.65 9 21 9M14 6H18C18.55 6 19 6.45 19 7V9.78C18.39 10.33 18 11.12 18 12V14H13V7C13 6.45 13.45 6 14 6M5 7C5 6.45 5.45 6 6 6H10C10.55 6 11 6.45 11 7V14H6V12C6 11.12 5.61 10.33 5 9.78V7M22 17C22 17.55 21.55 18 21 18H3C2.45 18 2 17.55 2 17V12C2 11.45 2.45 11 3 11S4 11.45 4 12V16H20V12C20 11.45 20.45 11 21 11S22 11.45 22 12V17Z", "mdiBed": "M19,7H11V14H3V5H1V20H3V17H21V20H23V11A4,4 0 0,0 19,7M7,13A3,3 0 0,0 10,10A3,3 0 0,0 7,7A3,3 0 0,0 4,10A3,3 0 0,0 7,13Z", "mdiBedKing": "M6 5C5.47 5 5 5.21 4.59 5.6S4 6.45 4 7V10C3.45 10 3 10.19 2.6 10.59S2 11.47 2 12V17H3.33L4 19H5L5.67 17H18.33L19 19H20L20.67 17H22V12C22 11.47 21.79 11 21.4 10.59C21 10.19 20.55 10 20 10V7C20 6.45 19.81 6 19.41 5.6S18.53 5 18 5M6 7H11V10H6M13 7H18V10H13Z", "mdiBedOutline": "M7 14C8.66 14 10 12.66 10 11C10 9.34 8.66 8 7 8C5.34 8 4 9.34 4 11C4 12.66 5.34 14 7 14M7 10C7.55 10 8 10.45 8 11C8 11.55 7.55 12 7 12C6.45 12 6 11.55 6 11C6 10.45 6.45 10 7 10M19 7H11V15H3V5H1V20H3V17H21V20H23V11C23 8.79 21.21 7 19 7M21 15H13V9H19C20.1 9 21 9.9 21 11Z", "mdiCountertop": "M18 10V7C18 5.34 16.66 4 15 4S12 5.34 12 7H14C14 6.45 14.45 6 15 6S16 6.45 16 7V10H8C9.1 10 10 9.1 10 8V4H4V8C4 9.1 4.9 10 6 10H2V12H4V20H20V12H22V10H18M13 18H11V12H13V18Z", "mdiFridge": "M7,2H17A2,2 0 0,1 19,4V9H5V4A2,2 0 0,1 7,2M19,19A2,2 0 0,1 17,21V22H15V21H9V22H7V21A2,2 0 0,1 5,19V10H19V19M8,5V7H10V5H8M8,12V15H10V12H8Z", "mdiFridgeOutline": "M9,21V22H7V21A2,2 0 0,1 5,19V4A2,2 0 0,1 7,2H17A2,2 0 0,1 19,4V19A2,2 0 0,1 17,21V22H15V21H9M7,4V9H17V4H7M7,19H17V11H7V19M8,12H10V15H8V12M8,6H10V8H8V6Z", "mdiShower": "M21,14V15C21,16.91 19.93,18.57 18.35,19.41L19,22H17L16.5,20C16.33,20 16.17,20 16,20H8C7.83,20 7.67,20 7.5,20L7,22H5L5.65,19.41C4.07,18.57 3,16.91 3,15V14H2V12H20V5A1,1 0 0,0 19,4C18.5,4 18.12,4.34 18,4.79C18.63,5.33 19,6.13 19,7H13A3,3 0 0,1 16,4C16.06,4 16.11,4 16.17,4C16.58,2.84 17.69,2 19,2A3,3 0 0,1 22,5V14H21V14M19,14H5V15A3,3 0 0,0 8,18H16A3,3 0 0,0 19,15V14Z", "mdiShowerHead": "M20,20A1,1 0 0,1 21,21A1,1 0 0,1 20,22A1,1 0 0,1 19,21A1,1 0 0,1 20,20M16,20A1,1 0 0,1 17,21A1,1 0 0,1 16,22A1,1 0 0,1 15,21A1,1 0 0,1 16,20M12,20A1,1 0 0,1 13,21A1,1 0 0,1 12,22A1,1 0 0,1 11,21A1,1 0 0,1 12,20M8,20A1,1 0 0,1 9,21A1,1 0 0,1 8,22A1,1 0 0,1 7,21A1,1 0 0,1 8,20M4,20A1,1 0 0,1 5,21A1,1 0 0,1 4,22A1,1 0 0,1 3,21A1,1 0 0,1 4,20M6,17A1,1 0 0,1 7,18A1,1 0 0,1 6,19H6A1,1 0 0,1 5,18A1,1 0 0,1 6,17H6M10,17A1,1 0 0,1 11,18A1,1 0 0,1 10,19A1,1 0 0,1 9,18A1,1 0 0,1 10,17M14,17A1,1 0 0,1 15,18A1,1 0 0,1 14,19A1,1 0 0,1 13,18A1,1 0 0,1 14,17M18,17A1,1 0 0,1 19,18A1,1 0 0,1 18,19A1,1 0 0,1 17,18A1,1 0 0,1 18,17M8,14A1,1 0 0,1 9,15A1,1 0 0,1 8,16A1,1 0 0,1 7,15A1,1 0 0,1 8,14M12,14A1,1 0 0,1 13,15A1,1 0 0,1 12,16A1,1 0 0,1 11,15A1,1 0 0,1 12,14M16,14A1,1 0 0,1 17,15A1,1 0 0,1 16,16A1,1 0 0,1 15,15A1,1 0 0,1 16,14M19,12H5V10H19V12M17.92,9H6.08C6.5,6.5 8.5,4.5 11,4.08V2H13V4.08C15.5,4.5 17.5,6.5 17.92,9Z", "mdiToilet": "M9,22H17V19.5C19.41,17.87 21,15.12 21,12V4A2,2 0 0,0 19,2H15C13.89,2 13,2.9 13,4V12H3C3,15.09 5,18 9,19.5V22M5.29,14H18.71C18.14,15.91 16.77,17.5 15,18.33V20H11V18.33C9,18 5.86,15.91 5.29,14M15,4H19V12H15V4M16,5V8H18V5H16Z", "mdiStairs": "M15,5V9H11V13H7V17H3V20H10V16H14V12H18V8H22V5H15Z", "mdiDoor": "M8,3C6.89,3 6,3.89 6,5V21H18V5C18,3.89 17.11,3 16,3H8M8,5H16V19H8V5M13,11V13H15V11H13Z", "mdiDoorOpen": "M12,3C10.89,3 10,3.89 10,5H3V19H2V21H22V19H21V5C21,3.89 20.11,3 19,3H12M12,5H19V19H12V5M5,11H7V13H5V11Z", "mdiDoorClosed": "M16,11H18V13H16V11M12,3H19C20.11,3 21,3.89 21,5V19H22V21H2V19H10V5C10,3.89 10.89,3 12,3M12,5V19H19V5H12Z", "mdiGarage": "M19,20H17V11H7V20H5V9L12,5L19,9V20M8,12H16V14H8V12M8,15H16V17H8V15M16,18V20H8V18H16Z", "mdiGarageOpen": "M19,20H17V11H7V20H5V9L12,5L19,9V20M8,12H16V14H8V12Z", "mdiHome": "M10,20V14H14V20H19V12H22L12,3L2,12H5V20H10Z", "mdiHomeOutline": "M12 5.69L17 10.19V18H15V12H9V18H7V10.19L12 5.69M12 3L2 12H5V20H11V14H13V20H19V12H22", "mdiHomeVariant": "M12,3L20,9V21H15V14H9V21H4V9L12,3Z", "mdiStove": "M6,14H8L11,17H9L6,14M4,4H5V3A1,1 0 0,1 6,2H10A1,1 0 0,1 11,3V4H13V3A1,1 0 0,1 14,2H18A1,1 0 0,1 19,3V4H20A2,2 0 0,1 22,6V19A2,2 0 0,1 20,21V22H17V21H7V22H4V21A2,2 0 0,1 2,19V6A2,2 0 0,1 4,4M18,7A1,1 0 0,1 19,8A1,1 0 0,1 18,9A1,1 0 0,1 17,8A1,1 0 0,1 18,7M14,7A1,1 0 0,1 15,8A1,1 0 0,1 14,9A1,1 0 0,1 13,8A1,1 0 0,1 14,7M20,6H4V10H20V6M4,19H20V12H4V19M6,7A1,1 0 0,1 7,8A1,1 0 0,1 6,9A1,1 0 0,1 5,8A1,1 0 0,1 6,7M13,14H15L18,17H16L13,14Z", "mdiWardrobe": "M4 4V19C4 20.1 4.9 21 6 21V22H8V21H11.5V2H6C4.9 2 4 2.9 4 4M8 10H10V13H8V10M18 2H12.5V21H16V22H18V21C19.1 21 20 20.1 20 19V4C20 2.9 19.1 2 18 2M16 13H14V10H16V13Z", "mdiDesk": "M3 6H21C21.55 6 22 6.45 22 7C22 7.55 21.55 8 21 8V19H19V17H15V19H13V8H5V19H3V8C2.45 8 2 7.55 2 7C2 6.45 2.45 6 3 6M16 10.5V11H18V10.5C18 10.22 17.78 10 17.5 10H16.5C16.22 10 16 10.22 16 10.5M16 14.5V15H18V14.5C18 14.22 17.78 14 17.5 14H16.5C16.22 14 16 14.22 16 14.5Z", "mdiTable": "M5,4H19A2,2 0 0,1 21,6V18A2,2 0 0,1 19,20H5A2,2 0 0,1 3,18V6A2,2 0 0,1 5,4M5,8V12H11V8H5M13,8V12H19V8H13M5,14V18H11V14H5M13,14V18H19V14H13Z", "mdiTableFurniture": "M2 7H22V10H20L21 19H18.5L17.94 14H6.06L5.5 19H3L4 10H2V7M17.5 10H6.5L6.29 12H17.71L17.5 10Z", "mdiBalcony": "M10 10V12H8V10H10M16 12V10H14V12H16M21 14V22H3V14H4V10C4 5.58 7.58 2 12 2S20 5.58 20 10V14H21M7 16H5V20H7V16M11 16H9V20H11V16M11 4.08C8.16 4.56 6 7.03 6 10V14H11V4.08M13 14H18V10C18 7.03 15.84 4.56 13 4.08V14M15 16H13V20H15V16M19 16H17V20H19V16Z", "mdiHomeFloor1": "M12,3L2,12H5V20H19V12H22L12,3M10,8H14V18H12V10H10V8Z", "mdiHomeFloor0": "M11,10H13V16H11V10M22,12H19V20H5V12H2L12,3L22,12M15,10A2,2 0 0,0 13,8H11A2,2 0 0,0 9,10V16A2,2 0 0,0 11,18H13A2,2 0 0,0 15,16V10Z", "mdiStairsUp": "M15 6H22V9H18V13H14V17H10V21H3V18H7V14H11V10H15V6M10.17 6.66L4.66 12.17L2.83 10.34L8.34 4.83L6.5 3H12V8.5L10.17 6.66Z", "mdiStairsDown": "M15 6H22V9H18V13H14V17H10V21H3V18H7V14H11V10H15V6M4.83 8.34L10.34 2.83L12.17 4.66L6.66 10.17L8.5 12H3V6.5L4.83 8.34Z", "mdiMirror": "M12 1C16.69 1 20.5 5.93 20.5 12C20.5 18.08 16.69 23 12 23C7.31 23 3.5 18.08 3.5 12C3.5 5.93 7.31 1 12 1M12 3C8.41 3 5.5 7.03 5.5 12C5.5 16.97 8.41 21 12 21C15.59 21 18.5 16.97 18.5 12C18.5 7.03 15.59 3 12 3M8.29 10.28L11.53 7.03L12.59 8.09L9.35 11.34L8.29 10.28M8.7 14.61L14.36 8.95L15.42 10L9.76 15.67L8.7 14.61Z", "mdiFlowerTulip": "M3,13A9,9 0 0,0 12,22A9,9 0 0,0 3,13M12,22A9,9 0 0,0 21,13A9,9 0 0,0 12,22M18,3V8A6,6 0 0,1 12,14A6,6 0 0,1 6,8V3C6.74,3 7.47,3.12 8.16,3.39C8.71,3.62 9.2,3.96 9.61,4.39L12,2L14.39,4.39C14.8,3.96 15.29,3.62 15.84,3.39C16.53,3.12 17.26,3 18,3Z", "mdiBlindsHorizontal": "M20 19V3H4V19H2V21H22V19H20M16 9H18V11H16V9M14 11H6V9H14V11M18 7H16V5H18V7M14 5V7H6V5H14M6 19V13H14V14.82C13.55 15.14 13.25 15.66 13.25 16.25C13.25 17.22 14.03 18 15 18S16.75 17.22 16.75 16.25C16.75 15.66 16.45 15.13 16 14.82V13H18V19H6Z", "mdiBlindsHorizontalClosed": "M20 19V3H4V19H2V21H13.25C13.25 21.97 14.03 22.75 15 22.75S16.75 21.97 16.75 21H22V19H20M18 11H16V9H18V11M14 11H6V9H14V11M14 13V15H6V13H14M16 13H18V15H16V13M18 7H16V5H18V7M14 5V7H6V5H14M6 19V17H14V19H6M16 19V17H18V19H16Z", "mdiBlinds": "M3,2H21A1,1 0 0,1 22,3V5A1,1 0 0,1 21,6H20V13A1,1 0 0,1 19,14H13V16.17C14.17,16.58 15,17.69 15,19A3,3 0 0,1 12,22A3,3 0 0,1 9,19C9,17.69 9.83,16.58 11,16.17V14H5A1,1 0 0,1 4,13V6H3A1,1 0 0,1 2,5V3A1,1 0 0,1 3,2M12,18A1,1 0 0,0 11,19A1,1 0 0,0 12,20A1,1 0 0,0 13,19A1,1 0 0,0 12,18Z", "mdiBlindsOpen": "M3 2H21C21.55 2 22 2.45 22 3V5C22 5.55 21.55 6 21 6H20V7C20 7.55 19.55 8 19 8H13V10.17C14.17 10.58 15 11.7 15 13C15 14.66 13.66 16 12 16C10.34 16 9 14.66 9 13C9 11.69 9.84 10.58 11 10.17V8H5C4.45 8 4 7.55 4 7V6H3C2.45 6 2 5.55 2 5V3C2 2.45 2.45 2 3 2M12 12C11.45 12 11 12.45 11 13C11 13.55 11.45 14 12 14C12.55 14 13 13.55 13 13C13 12.45 12.55 12 12 12Z", "mdiWindowShutter": "M3 4H21V8H19V20H17V8H7V20H5V8H3V4M8 9H16V11H8V9M8 12H16V14H8V12M8 15H16V17H8V15M8 18H16V20H8V18Z", "mdiWindowShutterOpen": "M3 4H21V8H19V20H17V8H7V20H5V8H3V4M8 9H16V11H8V9Z", "mdiWindowShutterAlert": "M2 4H20V8H18V20H16V8H6V20H4V8H2V4M7 9H15V11H7V9M7 12H15V14H7V12M20 19V17H22V19H20M20 15V10H22V15H20Z", "mdiCurtains": "M23 3H1V1H23V3M2 22H6C6 19 4 17 4 17C10 13 11 4 11 4H2V22M22 4H13C13 4 14 13 20 17C20 17 18 19 18 22H22V4Z", "mdiCurtainsClosed": "M23 3H1V1H23V3M2 22H11V4H2V22M22 4H13V22H22V4Z", "mdiRollerShade": "M20 19V3H4V19H2V21H22V19H20M6 19V13H11V14.8C10.6 15.1 10.2 15.6 10.2 16.2C10.2 17.2 11 18 12 18S13.8 17.2 13.8 16.2C13.8 15.6 13.5 15.1 13 14.8V13H18V19H6Z", "mdiRollerShadeClosed": "M20 19V3H4V19H2V21H10.25C10.25 21.97 11.03 22.75 12 22.75S13.75 21.97 13.75 21H22V19H20M6 19V17H11V19H6M13 19V17H18V19H13Z", "mdiWindowOpen": "M6,8H10V6H14V8H18V4H6V8M18,10H6V15H18V10M6,20H18V17H6V20M6,2H18A2,2 0 0,1 20,4V20A2,2 0 0,1 18,22H6A2,2 0 0,1 4,20V4A2,2 0 0,1 6,2Z", "mdiWindowClosed": "M6,11H10V9H14V11H18V4H6V11M18,13H6V20H18V13M6,2H18A2,2 0 0,1 20,4V20A2,2 0 0,1 18,22H6A2,2 0 0,1 4,20V4A2,2 0 0,1 6,2Z", "mdiThermometer": "M15 13V5A3 3 0 0 0 9 5V13A5 5 0 1 0 15 13M12 4A1 1 0 0 1 13 5V8H11V5A1 1 0 0 1 12 4Z", "mdiThermometerLow": "M15 13V5A3 3 0 0 0 9 5V13A5 5 0 1 0 15 13M12 4A1 1 0 0 1 13 5V12H11V5A1 1 0 0 1 12 4Z", "mdiThermometerHigh": "M15 13V5A3 3 0 0 0 9 5V13A5 5 0 1 0 15 13M12 4A1 1 0 0 1 13 5H11A1 1 0 0 1 12 4Z", "mdiRadiator": "M7.95,3L6.53,5.19L7.95,7.4H7.94L5.95,10.5L4.22,9.6L5.64,7.39L4.22,5.19L6.22,2.09L7.95,3M13.95,2.89L12.53,5.1L13.95,7.3L13.94,7.31L11.95,10.4L10.22,9.5L11.64,7.3L10.22,5.1L12.22,2L13.95,2.89M20,2.89L18.56,5.1L20,7.3V7.31L18,10.4L16.25,9.5L17.67,7.3L16.25,5.1L18.25,2L20,2.89M2,22V14A2,2 0 0,1 4,12H20A2,2 0 0,1 22,14V22H20V20H4V22H2M6,14A1,1 0 0,0 5,15V17A1,1 0 0,0 6,18A1,1 0 0,0 7,17V15A1,1 0 0,0 6,14M10,14A1,1 0 0,0 9,15V17A1,1 0 0,0 10,18A1,1 0 0,0 11,17V15A1,1 0 0,0 10,14M14,14A1,1 0 0,0 13,15V17A1,1 0 0,0 14,18A1,1 0 0,0 15,17V15A1,1 0 0,0 14,14M18,14A1,1 0 0,0 17,15V17A1,1 0 0,0 18,18A1,1 0 0,0 19,17V15A1,1 0 0,0 18,14Z", "mdiRadiatorOff": "M3.28,2L2,3.27L4.77,6.04L5.64,7.39L4.22,9.6L5.95,10.5L7.23,8.5L10.73,12H4A2,2 0 0,0 2,14V22H4V20H18.73L20,21.27V22H22V20.73L22,20.72V20.72L3.28,2M7,17A1,1 0 0,1 6,18A1,1 0 0,1 5,17V15A1,1 0 0,1 6,14A1,1 0 0,1 7,15V17M11,17A1,1 0 0,1 10,18A1,1 0 0,1 9,17V15A1,1 0 0,1 10,14A1,1 0 0,1 11,15V17M15,17A1,1 0 0,1 14,18A1,1 0 0,1 13,17V15C13,14.79 13.08,14.61 13.18,14.45L15,16.27V17M16.25,9.5L17.67,7.3L16.25,5.1L18.25,2L20,2.89L18.56,5.1L20,7.3V7.31L18,10.4L16.25,9.5M22,14V18.18L19,15.18V15A1,1 0 0,0 18,14C17.95,14 17.9,14 17.85,14.03L15.82,12H20C21.11,12 22,12.9 22,14M11.64,7.3L10.22,5.1L12.22,2L13.95,2.89L12.53,5.1L13.95,7.3L13.94,7.31L12.84,9L11.44,7.62L11.64,7.3M7.5,3.69L6.1,2.28L6.22,2.09L7.95,3L7.5,3.69Z", "mdiFan": "M12,11A1,1 0 0,0 11,12A1,1 0 0,0 12,13A1,1 0 0,0 13,12A1,1 0 0,0 12,11M12.5,2C17,2 17.11,5.57 14.75,6.75C13.76,7.24 13.32,8.29 13.13,9.22C13.61,9.42 14.03,9.73 14.35,10.13C18.05,8.13 22.03,8.92 22.03,12.5C22.03,17 18.46,17.1 17.28,14.73C16.78,13.74 15.72,13.3 14.79,13.11C14.59,13.59 14.28,14 13.88,14.34C15.87,18.03 15.08,22 11.5,22C7,22 6.91,18.42 9.27,17.24C10.25,16.75 10.69,15.71 10.89,14.79C10.4,14.59 9.97,14.27 9.65,13.87C5.96,15.85 2,15.07 2,11.5C2,7 5.56,6.89 6.74,9.26C7.24,10.25 8.29,10.68 9.22,10.87C9.41,10.39 9.73,9.97 10.14,9.65C8.15,5.96 8.94,2 12.5,2Z", "mdiFanOff": "M12.5,2C9.64,2 8.57,4.55 9.29,7.47L15,13.16C15.87,13.37 16.81,13.81 17.28,14.73C18.46,17.1 22.03,17 22.03,12.5C22.03,8.92 18.05,8.13 14.35,10.13C14.03,9.73 13.61,9.42 13.13,9.22C13.32,8.29 13.76,7.24 14.75,6.75C17.11,5.57 17,2 12.5,2M3.28,4L2,5.27L4.47,7.73C3.22,7.74 2,8.87 2,11.5C2,15.07 5.96,15.85 9.65,13.87C9.97,14.27 10.4,14.59 10.89,14.79C10.69,15.71 10.25,16.75 9.27,17.24C6.91,18.42 7,22 11.5,22C13.8,22 14.94,20.36 14.94,18.21L18.73,22L20,20.72L3.28,4Z", "mdiAirConditioner": "M6.59,0.66C8.93,-1.15 11.47,1.06 12.04,4.5C12.47,4.5 12.89,4.62 13.27,4.84C13.79,4.24 14.25,3.42 14.07,2.5C13.65,0.35 16.06,-1.39 18.35,1.58C20.16,3.92 17.95,6.46 14.5,7.03C14.5,7.46 14.39,7.89 14.16,8.27C14.76,8.78 15.58,9.24 16.5,9.06C18.63,8.64 20.38,11.04 17.41,13.34C15.07,15.15 12.53,12.94 11.96,9.5C11.53,9.5 11.11,9.37 10.74,9.15C10.22,9.75 9.75,10.58 9.93,11.5C10.35,13.64 7.94,15.39 5.65,12.42C3.83,10.07 6.05,7.53 9.5,6.97C9.5,6.54 9.63,6.12 9.85,5.74C9.25,5.23 8.43,4.76 7.5,4.94C5.37,5.36 3.62,2.96 6.59,0.66M5,16H7A2,2 0 0,1 9,18V24H7V22H5V24H3V18A2,2 0 0,1 5,16M5,18V20H7V18H5M12.93,16H15L12.07,24H10L12.93,16M18,16H21V18H18V22H21V24H18A2,2 0 0,1 16,22V18A2,2 0 0,1 18,16Z", "mdiAirFilter": "M19,18.31V20A2,2 0 0,1 17,22H7A2,2 0 0,1 5,20V16.3C4.54,16.12 3.95,16 3,16A1,1 0 0,1 2,15A1,1 0 0,1 3,14C3.82,14 4.47,14.08 5,14.21V12.3C4.54,12.12 3.95,12 3,12A1,1 0 0,1 2,11A1,1 0 0,1 3,10C3.82,10 4.47,10.08 5,10.21V8.3C4.54,8.12 3.95,8 3,8A1,1 0 0,1 2,7A1,1 0 0,1 3,6C3.82,6 4.47,6.08 5,6.21V4A2,2 0 0,1 7,2H17A2,2 0 0,1 19,4V6.16C20.78,6.47 21.54,7.13 21.71,7.29C22.1,7.68 22.1,8.32 21.71,8.71C21.32,9.1 20.8,9.09 20.29,8.71V8.71C20.29,8.71 19.25,8 17,8C15.74,8 14.91,8.41 13.95,8.9C12.91,9.41 11.74,10 10,10C9.64,10 9.31,10 9,9.96V7.95C9.3,8 9.63,8 10,8C11.26,8 12.09,7.59 13.05,7.11C14.09,6.59 15.27,6 17,6V4H7V20H17V18C18.5,18 18.97,18.29 19,18.31M17,10C15.27,10 14.09,10.59 13.05,11.11C12.09,11.59 11.26,12 10,12C9.63,12 9.3,12 9,11.95V13.96C9.31,14 9.64,14 10,14C11.74,14 12.91,13.41 13.95,12.9C14.91,12.42 15.74,12 17,12C19.25,12 20.29,12.71 20.29,12.71V12.71C20.8,13.1 21.32,13.1 21.71,12.71C22.1,12.32 22.1,11.69 21.71,11.29C21.5,11.08 20.25,10 17,10M17,14C15.27,14 14.09,14.59 13.05,15.11C12.09,15.59 11.26,16 10,16C9.63,16 9.3,16 9,15.95V17.96C9.31,18 9.64,18 10,18C11.74,18 12.91,17.41 13.95,16.9C14.91,16.42 15.74,16 17,16C19.25,16 20.29,16.71 20.29,16.71V16.71C20.8,17.1 21.32,17.1 21.71,16.71C22.1,16.32 22.1,15.69 21.71,15.29C21.5,15.08 20.25,14 17,14Z", "mdiAirPurifier": "M11,9A4,4 0 0,1 15,13A4,4 0 0,1 11,17A4,4 0 0,1 7,13A4,4 0 0,1 11,9M11,11A2,2 0 0,0 9,13A2,2 0 0,0 11,15A2,2 0 0,0 13,13A2,2 0 0,0 11,11M7,4H14A4,4 0 0,1 18,8V9H16V8A2,2 0 0,0 14,6H7A2,2 0 0,0 5,8V20H16V18H18V22H3V8A4,4 0 0,1 7,4M16,11C18.5,11 18.5,9 21,9V11C18.5,11 18.5,13 16,13V11M16,15C18.5,15 18.5,13 21,13V15C18.5,15 18.5,17 16,17V15Z", "mdiSnowflake": "M20.79,13.95L18.46,14.57L16.46,13.44V10.56L18.46,9.43L20.79,10.05L21.31,8.12L19.54,7.65L20,5.88L18.07,5.36L17.45,7.69L15.45,8.82L13,7.38V5.12L14.71,3.41L13.29,2L12,3.29L10.71,2L9.29,3.41L11,5.12V7.38L8.5,8.82L6.5,7.69L5.92,5.36L4,5.88L4.47,7.65L2.7,8.12L3.22,10.05L5.55,9.43L7.55,10.56V13.45L5.55,14.58L3.22,13.96L2.7,15.89L4.47,16.36L4,18.12L5.93,18.64L6.55,16.31L8.55,15.18L11,16.62V18.88L9.29,20.59L10.71,22L12,20.71L13.29,22L14.7,20.59L13,18.88V16.62L15.5,15.17L17.5,16.3L18.12,18.63L20,18.12L19.53,16.35L21.3,15.88L20.79,13.95M9.5,10.56L12,9.11L14.5,10.56V13.44L12,14.89L9.5,13.44V10.56Z", "mdiFire": "M17.66 11.2C17.43 10.9 17.15 10.64 16.89 10.38C16.22 9.78 15.46 9.35 14.82 8.72C13.33 7.26 13 4.85 13.95 3C13 3.23 12.17 3.75 11.46 4.32C8.87 6.4 7.85 10.07 9.07 13.22C9.11 13.32 9.15 13.42 9.15 13.55C9.15 13.77 9 13.97 8.8 14.05C8.57 14.15 8.33 14.09 8.14 13.93C8.08 13.88 8.04 13.83 8 13.76C6.87 12.33 6.69 10.28 7.45 8.64C5.78 10 4.87 12.3 5 14.47C5.06 14.97 5.12 15.47 5.29 15.97C5.43 16.57 5.7 17.17 6 17.7C7.08 19.43 8.95 20.67 10.96 20.92C13.1 21.19 15.39 20.8 17.03 19.32C18.86 17.66 19.5 15 18.56 12.72L18.43 12.46C18.22 12 17.66 11.2 17.66 11.2M14.5 17.5C14.22 17.74 13.76 18 13.4 18.1C12.28 18.5 11.16 17.94 10.5 17.28C11.69 17 12.4 16.12 12.61 15.23C12.78 14.43 12.46 13.77 12.33 13C12.21 12.26 12.23 11.63 12.5 10.94C12.69 11.32 12.89 11.7 13.13 12C13.9 13 15.11 13.44 15.37 14.8C15.41 14.94 15.43 15.08 15.43 15.23C15.46 16.05 15.1 16.95 14.5 17.5H14.5Z", "mdiWeatherSunny": "M12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,2L14.39,5.42C13.65,5.15 12.84,5 12,5C11.16,5 10.35,5.15 9.61,5.42L12,2M3.34,7L7.5,6.65C6.9,7.16 6.36,7.78 5.94,8.5C5.5,9.24 5.25,10 5.11,10.79L3.34,7M3.36,17L5.12,13.23C5.26,14 5.53,14.78 5.95,15.5C6.37,16.24 6.91,16.86 7.5,17.37L3.36,17M20.65,7L18.88,10.79C18.74,10 18.47,9.23 18.05,8.5C17.63,7.78 17.1,7.15 16.5,6.64L20.65,7M20.64,17L16.5,17.36C17.09,16.85 17.62,16.22 18.04,15.5C18.46,14.77 18.73,14 18.87,13.21L20.64,17M12,22L9.59,18.56C10.33,18.83 11.14,19 12,19C12.82,19 13.63,18.83 14.37,18.56L12,22Z", "mdiWaterPercent": "M12,3.25C12,3.25 6,10 6,14C6,17.32 8.69,20 12,20A6,6 0 0,0 18,14C18,10 12,3.25 12,3.25M14.47,9.97L15.53,11.03L9.53,17.03L8.47,15.97M9.75,10A1.25,1.25 0 0,1 11,11.25A1.25,1.25 0 0,1 9.75,12.5A1.25,1.25 0 0,1 8.5,11.25A1.25,1.25 0 0,1 9.75,10M14.25,14.5A1.25,1.25 0 0,1 15.5,15.75A1.25,1.25 0 0,1 14.25,17A1.25,1.25 0 0,1 13,15.75A1.25,1.25 0 0,1 14.25,14.5Z", "mdiHeatWave": "M8.5 4.5L5.4 9.5L8.5 14.7L5.2 20.5L3.4 19.6L6.1 14.7L3 9.5L6.7 3.6L8.5 4.5M14.7 4.4L11.6 9.5L14.7 14.5L11.4 20.3L9.6 19.4L12.3 14.5L9.2 9.5L12.9 3.5L14.7 4.4M21 4.4L17.9 9.5L21 14.5L17.7 20.3L15.9 19.4L18.6 14.5L15.5 9.5L19.2 3.5L21 4.4", "mdiTelevision": "M21,17H3V5H21M21,3H3A2,2 0 0,0 1,5V17A2,2 0 0,0 3,19H8V21H16V19H21A2,2 0 0,0 23,17V5A2,2 0 0,0 21,3Z", "mdiTelevisionClassic": "M8.16,3L6.75,4.41L9.34,7H4C2.89,7 2,7.89 2,9V19C2,20.11 2.89,21 4,21H20C21.11,21 22,20.11 22,19V9C22,7.89 21.11,7 20,7H14.66L17.25,4.41L15.84,3L12,6.84L8.16,3M4,9H17V19H4V9M19.5,9A1,1 0 0,1 20.5,10A1,1 0 0,1 19.5,11A1,1 0 0,1 18.5,10A1,1 0 0,1 19.5,9M19.5,12A1,1 0 0,1 20.5,13A1,1 0 0,1 19.5,14A1,1 0 0,1 18.5,13A1,1 0 0,1 19.5,12Z", "mdiSpeaker": "M12,12A3,3 0 0,0 9,15A3,3 0 0,0 12,18A3,3 0 0,0 15,15A3,3 0 0,0 12,12M12,20A5,5 0 0,1 7,15A5,5 0 0,1 12,10A5,5 0 0,1 17,15A5,5 0 0,1 12,20M12,4A2,2 0 0,1 14,6A2,2 0 0,1 12,8C10.89,8 10,7.1 10,6C10,4.89 10.89,4 12,4M17,2H7C5.89,2 5,2.89 5,4V20A2,2 0 0,0 7,22H17A2,2 0 0,0 19,20V4C19,2.89 18.1,2 17,2Z", "mdiSpeakerMultiple": "M14,10A3,3 0 0,0 11,13A3,3 0 0,0 14,16A3,3 0 0,0 17,13A3,3 0 0,0 14,10M14,18A5,5 0 0,1 9,13A5,5 0 0,1 14,8A5,5 0 0,1 19,13A5,5 0 0,1 14,18M14,2A2,2 0 0,1 16,4A2,2 0 0,1 14,6A2,2 0 0,1 12,4A2,2 0 0,1 14,2M19,0H9A2,2 0 0,0 7,2V18A2,2 0 0,0 9,20H19A2,2 0 0,0 21,18V2A2,2 0 0,0 19,0M5,22H17V24H5A2,2 0 0,1 3,22V4H5", "mdiMusic": "M21,3V15.5A3.5,3.5 0 0,1 17.5,19A3.5,3.5 0 0,1 14,15.5A3.5,3.5 0 0,1 17.5,12C18.04,12 18.55,12.12 19,12.34V6.47L9,8.6V17.5A3.5,3.5 0 0,1 5.5,21A3.5,3.5 0 0,1 2,17.5A3.5,3.5 0 0,1 5.5,14C6.04,14 6.55,14.12 7,14.34V6L21,3Z", "mdiMusicNote": "M12 3V13.55C11.41 13.21 10.73 13 10 13C7.79 13 6 14.79 6 17S7.79 21 10 21 14 19.21 14 17V7H18V3H12Z", "mdiMovieOpen": "M20.84 2.18L16.91 2.96L19.65 6.5L21.62 6.1L20.84 2.18M13.97 3.54L12 3.93L14.75 7.46L16.71 7.07L13.97 3.54M9.07 4.5L7.1 4.91L9.85 8.44L11.81 8.05L9.07 4.5M4.16 5.5L3.18 5.69A2 2 0 0 0 1.61 8.04L2 10L6.9 9.03L4.16 5.5M2 10V20C2 21.11 2.9 22 4 22H20C21.11 22 22 21.11 22 20V10H2Z", "mdiMovie": "M18,4L20,8H17L15,4H13L15,8H12L10,4H8L10,8H7L5,4H4A2,2 0 0,0 2,6V18A2,2 0 0,0 4,20H20A2,2 0 0,0 22,18V4H18Z", "mdiCoffee": "M2,21H20V19H2M20,8H18V5H20M20,3H4V13A4,4 0 0,0 8,17H14A4,4 0 0,0 18,13V10H20A2,2 0 0,0 22,8V5C22,3.89 21.1,3 20,3Z", "mdiCoffeeMaker": "M18 6V4H20V2H6C4.9 2 4 2.9 4 4V20C4 21.1 4.9 22 6 22H20V20H15.97C17.2 19.09 18 17.64 18 16V11H8V16C8 17.64 8.81 19.09 10.03 20H6V4H8V6C8 6.55 8.45 7 9 7H17C17.55 7 18 6.55 18 6M13 8C13.55 8 14 8.45 14 9S13.55 10 13 10 12 9.55 12 9 12.45 8 13 8Z", "mdiSilverwareForkKnife": "M11,9H9V2H7V9H5V2H3V9C3,11.12 4.66,12.84 6.75,12.97V22H9.25V12.97C11.34,12.84 13,11.12 13,9V2H11V9M16,6V14H18.5V22H21V2C18.24,2 16,4.24 16,6Z", "mdiPartyPopper": "M14.53 1.45L13.45 2.53L15.05 4.13C15.27 4.38 15.38 4.67 15.38 5S15.27 5.64 15.05 5.86L11.5 9.47L12.5 10.55L16.13 6.94C16.66 6.35 16.92 5.7 16.92 5C16.92 4.3 16.66 3.64 16.13 3.05L14.53 1.45M10.55 3.47L9.47 4.55L10.08 5.11C10.3 5.33 10.41 5.63 10.41 6S10.3 6.67 10.08 6.89L9.47 7.45L10.55 8.53L11.11 7.92C11.64 7.33 11.91 6.69 11.91 6C11.91 5.28 11.64 4.63 11.11 4.03L10.55 3.47M21 5.06C20.31 5.06 19.67 5.33 19.08 5.86L13.45 11.5L14.53 12.5L20.11 6.94C20.36 6.69 20.66 6.56 21 6.56S21.64 6.69 21.89 6.94L22.5 7.55L23.53 6.47L22.97 5.86C22.38 5.33 21.72 5.06 21 5.06M7 8L2 22L16 17L7 8M19 11.06C18.3 11.06 17.66 11.33 17.06 11.86L15.47 13.45L16.55 14.53L18.14 12.94C18.39 12.69 18.67 12.56 19 12.56C19.33 12.56 19.63 12.69 19.88 12.94L21.5 14.53L22.55 13.5L20.95 11.86C20.36 11.33 19.7 11.06 19 11.06Z", "mdiBookOpenPageVariant": "M19 2L14 6.5V17.5L19 13V2M6.5 5C4.55 5 2.45 5.4 1 6.5V21.16C1 21.41 1.25 21.66 1.5 21.66C1.6 21.66 1.65 21.59 1.75 21.59C3.1 20.94 5.05 20.5 6.5 20.5C8.45 20.5 10.55 20.9 12 22C13.35 21.15 15.8 20.5 17.5 20.5C19.15 20.5 20.85 20.81 22.25 21.56C22.35 21.61 22.4 21.59 22.5 21.59C22.75 21.59 23 21.34 23 21.09V6.5C22.4 6.05 21.75 5.75 21 5.5V19C19.9 18.65 18.7 18.5 17.5 18.5C15.8 18.5 13.35 19.15 12 20V6.5C10.55 5.4 8.45 5 6.5 5Z", "mdiSleep": "M23,12H17V10L20.39,6H17V4H23V6L19.62,10H23V12M15,16H9V14L12.39,10H9V8H15V10L11.62,14H15V16M7,20H1V18L4.39,14H1V12H7V14L3.62,18H7V20Z", "mdiRun": "M13.5,5.5C14.59,5.5 15.5,4.58 15.5,3.5C15.5,2.38 14.59,1.5 13.5,1.5C12.39,1.5 11.5,2.38 11.5,3.5C11.5,4.58 12.39,5.5 13.5,5.5M9.89,19.38L10.89,15L13,17V23H15V15.5L12.89,13.5L13.5,10.5C14.79,12 16.79,13 19,13V11C17.09,11 15.5,10 14.69,8.58L13.69,7C13.29,6.38 12.69,6 12,6C11.69,6 11.5,6.08 11.19,6.08L6,8.28V13H8V9.58L9.79,8.88L8.19,17L3.29,16L2.89,18L9.89,19.38Z", "mdiAccountGroup": "M12,5.5A3.5,3.5 0 0,1 15.5,9A3.5,3.5 0 0,1 12,12.5A3.5,3.5 0 0,1 8.5,9A3.5,3.5 0 0,1 12,5.5M5,8C5.56,8 6.08,8.15 6.53,8.42C6.38,9.85 6.8,11.27 7.66,12.38C7.16,13.34 6.16,14 5,14A3,3 0 0,1 2,11A3,3 0 0,1 5,8M19,8A3,3 0 0,1 22,11A3,3 0 0,1 19,14C17.84,14 16.84,13.34 16.34,12.38C17.2,11.27 17.62,9.85 17.47,8.42C17.92,8.15 18.44,8 19,8M5.5,18.25C5.5,16.18 8.41,14.5 12,14.5C15.59,14.5 18.5,16.18 18.5,18.25V20H5.5V18.25M0,20V18.5C0,17.11 1.89,15.94 4.45,15.6C3.86,16.28 3.5,17.22 3.5,18.25V20H0M24,20H20.5V18.25C20.5,17.22 20.14,16.28 19.55,15.6C22.11,15.94 24,17.11 24,18.5V20Z", "mdiGamepadVariant": "M7,6H17A6,6 0 0,1 23,12A6,6 0 0,1 17,18C15.22,18 13.63,17.23 12.53,16H11.47C10.37,17.23 8.78,18 7,18A6,6 0 0,1 1,12A6,6 0 0,1 7,6M6,9V11H4V13H6V15H8V13H10V11H8V9H6M15.5,12A1.5,1.5 0 0,0 14,13.5A1.5,1.5 0 0,0 15.5,15A1.5,1.5 0 0,0 17,13.5A1.5,1.5 0 0,0 15.5,12M18.5,9A1.5,1.5 0 0,0 17,10.5A1.5,1.5 0 0,0 18.5,12A1.5,1.5 0 0,0 20,10.5A1.5,1.5 0 0,0 18.5,9Z", "mdiRadio": "M20,6A2,2 0 0,1 22,8V20A2,2 0 0,1 20,22H4A2,2 0 0,1 2,20V8C2,7.15 2.53,6.42 3.28,6.13L15.71,1L16.47,2.83L8.83,6H20M20,8H4V12H16V10H18V12H20V8M7,14A3,3 0 0,0 4,17A3,3 0 0,0 7,20A3,3 0 0,0 10,17A3,3 0 0,0 7,14Z", "mdiPodcast": "M17,18.25V21.5H7V18.25C7,16.87 9.24,15.75 12,15.75C14.76,15.75 17,16.87 17,18.25M12,5.5A6.5,6.5 0 0,1 18.5,12C18.5,13.25 18.15,14.42 17.54,15.41L16,14.04C16.32,13.43 16.5,12.73 16.5,12C16.5,9.5 14.5,7.5 12,7.5C9.5,7.5 7.5,9.5 7.5,12C7.5,12.73 7.68,13.43 8,14.04L6.46,15.41C5.85,14.42 5.5,13.25 5.5,12A6.5,6.5 0 0,1 12,5.5M12,1.5A10.5,10.5 0 0,1 22.5,12C22.5,14.28 21.77,16.39 20.54,18.11L19.04,16.76C19.96,15.4 20.5,13.76 20.5,12A8.5,8.5 0 0,0 12,3.5A8.5,8.5 0 0,0 3.5,12C3.5,13.76 4.04,15.4 4.96,16.76L3.46,18.11C2.23,16.39 1.5,14.28 1.5,12A10.5,10.5 0 0,1 12,1.5M12,9.5A2.5,2.5 0 0,1 14.5,12A2.5,2.5 0 0,1 12,14.5A2.5,2.5 0 0,1 9.5,12A2.5,2.5 0 0,1 12,9.5Z", "mdiMicrophone": "M12,2A3,3 0 0,1 15,5V11A3,3 0 0,1 12,14A3,3 0 0,1 9,11V5A3,3 0 0,1 12,2M19,11C19,14.53 16.39,17.44 13,17.93V21H11V17.93C7.61,17.44 5,14.53 5,11H7A5,5 0 0,0 12,16A5,5 0 0,0 17,11H19Z", "mdiProjector": "M16,6C14.87,6 13.77,6.35 12.84,7H4C2.89,7 2,7.89 2,9V15C2,16.11 2.89,17 4,17H5V18A1,1 0 0,0 6,19H8A1,1 0 0,0 9,18V17H15V18A1,1 0 0,0 16,19H18A1,1 0 0,0 19,18V17H20C21.11,17 22,16.11 22,15V9C22,7.89 21.11,7 20,7H19.15C18.23,6.35 17.13,6 16,6M16,7.5A3.5,3.5 0 0,1 19.5,11A3.5,3.5 0 0,1 16,14.5A3.5,3.5 0 0,1 12.5,11A3.5,3.5 0 0,1 16,7.5M4,9H8V10H4V9M16,9A2,2 0 0,0 14,11A2,2 0 0,0 16,13A2,2 0 0,0 18,11A2,2 0 0,0 16,9M4,11H8V12H4V11M4,13H8V14H4V13Z", "mdiProjectorScreen": "M4,2A1,1 0 0,0 3,3V4A1,1 0 0,0 4,5H5V14H11V16.59L6.79,20.79L8.21,22.21L11,19.41V22H13V19.41L15.79,22.21L17.21,20.79L13,16.59V14H19V5H20A1,1 0 0,0 21,4V3A1,1 0 0,0 20,2H4Z", "mdiGlassCocktail": "M7.5,7L5.5,5H18.5L16.5,7M11,13V19H6V21H18V19H13V13L21,5V3H3V5L11,13Z", "mdiPineTree": "M10,21V18H3L8,13H5L10,8H7L12,3L17,8H14L19,13H16L21,18H14V21H10Z", "mdiPlaylistPlay": "M3 10H14V12H3V10M3 6H14V8H3V6M3 14H10V16H3V14M16 13V21L22 17L16 13Z", "mdiBell": "M21,19V20H3V19L5,17V11C5,7.9 7.03,5.17 10,4.29C10,4.19 10,4.1 10,4A2,2 0 0,1 12,2A2,2 0 0,1 14,4C14,4.1 14,4.19 14,4.29C16.97,5.17 19,7.9 19,11V17L21,19M14,21A2,2 0 0,1 12,23A2,2 0 0,1 10,21", "mdiBellOff": "M20.84,22.73L18.11,20H3V19L5,17V11C5,9.86 5.29,8.73 5.83,7.72L1.11,3L2.39,1.73L22.11,21.46L20.84,22.73M19,15.8V11C19,7.9 16.97,5.17 14,4.29C14,4.19 14,4.1 14,4A2,2 0 0,0 12,2A2,2 0 0,0 10,4C10,4.1 10,4.19 10,4.29C9.39,4.47 8.8,4.74 8.26,5.09L19,15.8M12,23A2,2 0 0,0 14,21H10A2,2 0 0,0 12,23Z", "mdiBellRing": "M21,19V20H3V19L5,17V11C5,7.9 7.03,5.17 10,4.29C10,4.19 10,4.1 10,4A2,2 0 0,1 12,2A2,2 0 0,1 14,4C14,4.1 14,4.19 14,4.29C16.97,5.17 19,7.9 19,11V17L21,19M14,21A2,2 0 0,1 12,23A2,2 0 0,1 10,21M19.75,3.19L18.33,4.61C20.04,6.3 21,8.6 21,11H23C23,8.07 21.84,5.25 19.75,3.19M1,11H3C3,8.6 3.96,6.3 5.67,4.61L4.25,3.19C2.16,5.25 1,8.07 1,11Z", "mdiLock": "M12,17A2,2 0 0,0 14,15C14,13.89 13.1,13 12,13A2,2 0 0,0 10,15A2,2 0 0,0 12,17M18,8A2,2 0 0,1 20,10V20A2,2 0 0,1 18,22H6A2,2 0 0,1 4,20V10C4,8.89 4.9,8 6,8H7V6A5,5 0 0,1 12,1A5,5 0 0,1 17,6V8H18M12,3A3,3 0 0,0 9,6V8H15V6A3,3 0 0,0 12,3Z", "mdiLockOpenVariant": "M18 1C15.24 1 13 3.24 13 6V8H4C2.9 8 2 8.89 2 10V20C2 21.11 2.9 22 4 22H16C17.11 22 18 21.11 18 20V10C18 8.9 17.11 8 16 8H15V6C15 4.34 16.34 3 18 3C19.66 3 21 4.34 21 6V8H23V6C23 3.24 20.76 1 18 1M10 13C11.1 13 12 13.89 12 15C12 16.11 11.11 17 10 17C8.9 17 8 16.11 8 15C8 13.9 8.9 13 10 13Z", "mdiShieldHome": "M11,13H13V16H16V11H18L12,6L6,11H8V16H11V13M12,1L21,5V11C21,16.55 17.16,21.74 12,23C6.84,21.74 3,16.55 3,11V5L12,1Z", "mdiShieldCheck": "M10,17L6,13L7.41,11.59L10,14.17L16.59,7.58L18,9M12,1L3,5V11C3,16.55 6.84,21.74 12,23C17.16,21.74 21,16.55 21,11V5L12,1Z", "mdiShieldLock": "M12,1L3,5V11C3,16.55 6.84,21.74 12,23C17.16,21.74 21,16.55 21,11V5L12,1M12,7C13.4,7 14.8,8.1 14.8,9.5V11C15.4,11 16,11.6 16,12.3V15.8C16,16.4 15.4,17 14.7,17H9.2C8.6,17 8,16.4 8,15.7V12.2C8,11.6 8.6,11 9.2,11V9.5C9.2,8.1 10.6,7 12,7M12,8.2C11.2,8.2 10.5,8.7 10.5,9.5V11H13.5V9.5C13.5,8.7 12.8,8.2 12,8.2Z", "mdiRobotVacuum": "M12,2C14.65,2 17.19,3.06 19.07,4.93L17.65,6.35C16.15,4.85 14.12,4 12,4C9.88,4 7.84,4.84 6.35,6.35L4.93,4.93C6.81,3.06 9.35,2 12,2M3.66,6.5L5.11,7.94C4.39,9.17 4,10.57 4,12A8,8 0 0,0 12,20A8,8 0 0,0 20,12C20,10.57 19.61,9.17 18.88,7.94L20.34,6.5C21.42,8.12 22,10.04 22,12A10,10 0 0,1 12,22A10,10 0 0,1 2,12C2,10.04 2.58,8.12 3.66,6.5M12,6A6,6 0 0,1 18,12C18,13.59 17.37,15.12 16.24,16.24L14.83,14.83C14.08,15.58 13.06,16 12,16C10.94,16 9.92,15.58 9.17,14.83L7.76,16.24C6.63,15.12 6,13.59 6,12A6,6 0 0,1 12,6M12,8A1,1 0 0,0 11,9A1,1 0 0,0 12,10A1,1 0 0,0 13,9A1,1 0 0,0 12,8Z", "mdiWashingMachine": "M14.83,11.17C16.39,12.73 16.39,15.27 14.83,16.83C13.27,18.39 10.73,18.39 9.17,16.83L14.83,11.17M6,2H18A2,2 0 0,1 20,4V20A2,2 0 0,1 18,22H6A2,2 0 0,1 4,20V4A2,2 0 0,1 6,2M7,4A1,1 0 0,0 6,5A1,1 0 0,0 7,6A1,1 0 0,0 8,5A1,1 0 0,0 7,4M10,4A1,1 0 0,0 9,5A1,1 0 0,0 10,6A1,1 0 0,0 11,5A1,1 0 0,0 10,4M12,8A6,6 0 0,0 6,14A6,6 0 0,0 12,20A6,6 0 0,0 18,14A6,6 0 0,0 12,8Z", "mdiDishwasher": "M18,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V4A2,2 0 0,0 18,2M10,4A1,1 0 0,1 11,5A1,1 0 0,1 10,6A1,1 0 0,1 9,5A1,1 0 0,1 10,4M7,4A1,1 0 0,1 8,5A1,1 0 0,1 7,6A1,1 0 0,1 6,5A1,1 0 0,1 7,4M18,20H6V8H18V20M14.67,15.33C14.69,16.03 14.41,16.71 13.91,17.21C12.86,18.26 11.15,18.27 10.09,17.21C9.59,16.71 9.31,16.03 9.33,15.33C9.4,14.62 9.63,13.94 10,13.33C10.37,12.5 10.81,11.73 11.33,11L12,10C13.79,12.59 14.67,14.36 14.67,15.33", "mdiWater": "M12,20A6,6 0 0,1 6,14C6,10 12,3.25 12,3.25C12,3.25 18,10 18,14A6,6 0 0,1 12,20Z", "mdiWaterOff": "M20.84 22.73L16.29 18.18C15.2 19.3 13.69 20 12 20C8.69 20 6 17.31 6 14C6 12.67 6.67 11.03 7.55 9.44L1.11 3L2.39 1.73L22.11 21.46L20.84 22.73M18 14C18 10 12 3.25 12 3.25S10.84 4.55 9.55 6.35L17.95 14.75C18 14.5 18 14.25 18 14Z", "mdiWateringCan": "M18.5 7.47C17.76 8.2 17.57 9.25 17.92 10.15L15 13.07V11C15 10.45 14.55 10 14 10H12.97C13 9.83 13 9.67 13 9.5C13 6.46 10.54 4 7.5 4S2 6.46 2 9.5C2 11.21 2.78 12.73 4 13.74V20C4 20.55 4.45 21 5 21H14C14.55 21 15 20.55 15 20V15.89L19.33 11.56C20.23 11.91 21.28 11.73 22 11L18.5 7.47M4.05 10C4.03 9.83 4 9.67 4 9.5C4 7.57 5.57 6 7.5 6S11 7.57 11 9.5C11 9.67 10.97 9.83 10.95 10H4.05Z", "mdiFlower": "M3,13A9,9 0 0,0 12,22C12,17 7.97,13 3,13M12,5.5A2.5,2.5 0 0,1 14.5,8A2.5,2.5 0 0,1 12,10.5A2.5,2.5 0 0,1 9.5,8A2.5,2.5 0 0,1 12,5.5M5.6,10.25A2.5,2.5 0 0,0 8.1,12.75C8.63,12.75 9.12,12.58 9.5,12.31C9.5,12.37 9.5,12.43 9.5,12.5A2.5,2.5 0 0,0 12,15A2.5,2.5 0 0,0 14.5,12.5C14.5,12.43 14.5,12.37 14.5,12.31C14.88,12.58 15.37,12.75 15.9,12.75C17.28,12.75 18.4,11.63 18.4,10.25C18.4,9.25 17.81,8.4 16.97,8C17.81,7.6 18.4,6.74 18.4,5.75C18.4,4.37 17.28,3.25 15.9,3.25C15.37,3.25 14.88,3.41 14.5,3.69C14.5,3.63 14.5,3.56 14.5,3.5A2.5,2.5 0 0,0 12,1A2.5,2.5 0 0,0 9.5,3.5C9.5,3.56 9.5,3.63 9.5,3.69C9.12,3.41 8.63,3.25 8.1,3.25A2.5,2.5 0 0,0 5.6,5.75C5.6,6.74 6.19,7.6 7.03,8C6.19,8.4 5.6,9.25 5.6,10.25M12,22A9,9 0 0,0 21,13C16,13 12,17 12,22Z", "mdiLeaf": "M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z", "mdiCarElectric": "M18.92 2C18.72 1.42 18.16 1 17.5 1H6.5C5.84 1 5.29 1.42 5.08 2L3 8V16C3 16.55 3.45 17 4 17H5C5.55 17 6 16.55 6 16V15H18V16C18 16.55 18.45 17 19 17H20C20.55 17 21 16.55 21 16V8L18.92 2M6.5 12C5.67 12 5 11.33 5 10.5S5.67 9 6.5 9 8 9.67 8 10.5 7.33 12 6.5 12M17.5 12C16.67 12 16 11.33 16 10.5S16.67 9 17.5 9 19 9.67 19 10.5 18.33 12 17.5 12M5 7L6.5 2.5H17.5L19 7H5M7 20H11V18L17 21H13V23L7 20Z", "mdiEvStation": "M19.77,7.23L19.78,7.22L16.06,3.5L15,4.56L17.11,6.67C16.17,7.03 15.5,7.93 15.5,9A2.5,2.5 0 0,0 18,11.5C18.36,11.5 18.69,11.42 19,11.29V18.5A1,1 0 0,1 18,19.5A1,1 0 0,1 17,18.5V14A2,2 0 0,0 15,12H14V5A2,2 0 0,0 12,3H6A2,2 0 0,0 4,5V21H14V13.5H15.5V18.5A2.5,2.5 0 0,0 18,21A2.5,2.5 0 0,0 20.5,18.5V9C20.5,8.31 20.22,7.68 19.77,7.23M18,10A1,1 0 0,1 17,9A1,1 0 0,1 18,8A1,1 0 0,1 19,9A1,1 0 0,1 18,10M8,18V13.5H6L10,6V11H12L8,18Z", "mdiBatteryCharging": "M16.67,4H15V2H9V4H7.33A1.33,1.33 0 0,0 6,5.33V20.66C6,21.4 6.6,22 7.33,22H16.66C17.4,22 18,21.4 18,20.67V5.33C18,4.6 17.4,4 16.67,4M11,20V14.5H9L13,7V12.5H15", "mdiSolarPower": "M11.45,2V5.55L15,3.77L11.45,2M10.45,8L8,10.46L11.75,11.71L10.45,8M2,11.45L3.77,15L5.55,11.45H2M10,2H2V10C2.57,10.17 3.17,10.25 3.77,10.25C7.35,10.26 10.26,7.35 10.27,3.75C10.26,3.16 10.17,2.57 10,2M17,22V16H14L19,7V13H22L17,22Z", "mdiCctv": "M6.03 12.03L8.03 15.5L5.5 18.68L2 12.62L6.03 12.03M17 18V15.29C17.88 14.9 18.5 14.03 18.5 13C18.5 12.43 18.3 11.9 17.97 11.5L19.94 10.35C20.95 9.76 21.3 8.47 20.71 7.46L19.33 5.06C18.74 4.05 17.45 3.7 16.44 4.28L8.31 9C7.36 9.53 7.03 10.75 7.58 11.71L9.08 14.31C9.63 15.26 10.86 15.59 11.81 15.04L13.69 13.96C13.94 14.55 14.41 15.03 15 15.29V18C15 19.1 15.9 20 17 20H22V18H17Z", "mdiDoorbell": "M12 10C10.9 10 10 10.9 10 12S10.9 14 12 14 14 13.1 14 12 13.1 10 12 10M16 2H8C6.9 2 6 2.9 6 4V20C6 21.1 6.9 22 8 22H16C17.1 22 18 21.1 18 20V4C18 2.9 17.1 2 16 2M16 20H8V4H16V20Z", "mdiKey": "M7 14C5.9 14 5 13.1 5 12S5.9 10 7 10 9 10.9 9 12 8.1 14 7 14M12.6 10C11.8 7.7 9.6 6 7 6C3.7 6 1 8.7 1 12S3.7 18 7 18C9.6 18 11.8 16.3 12.6 14H16V18H20V14H23V10H12.6Z", "mdiPrinter": "M18,3H6V7H18M19,12A1,1 0 0,1 18,11A1,1 0 0,1 19,10A1,1 0 0,1 20,11A1,1 0 0,1 19,12M16,19H8V14H16M19,8H5A3,3 0 0,0 2,11V17H6V21H18V17H22V11A3,3 0 0,0 19,8Z", "mdiServer": "M4,1H20A1,1 0 0,1 21,2V6A1,1 0 0,1 20,7H4A1,1 0 0,1 3,6V2A1,1 0 0,1 4,1M4,9H20A1,1 0 0,1 21,10V14A1,1 0 0,1 20,15H4A1,1 0 0,1 3,14V10A1,1 0 0,1 4,9M4,17H20A1,1 0 0,1 21,18V22A1,1 0 0,1 20,23H4A1,1 0 0,1 3,22V18A1,1 0 0,1 4,17M9,5H10V3H9V5M9,13H10V11H9V13M9,21H10V19H9V21M5,3V5H7V3H5M5,11V13H7V11H5M5,19V21H7V19H5Z", "mdiRouterWireless": "M20.2,5.9L21,5.1C19.6,3.7 17.8,3 16,3C14.2,3 12.4,3.7 11,5.1L11.8,5.9C13,4.8 14.5,4.2 16,4.2C17.5,4.2 19,4.8 20.2,5.9M19.3,6.7C18.4,5.8 17.2,5.3 16,5.3C14.8,5.3 13.6,5.8 12.7,6.7L13.5,7.5C14.2,6.8 15.1,6.5 16,6.5C16.9,6.5 17.8,6.8 18.5,7.5L19.3,6.7M19,13H17V9H15V13H5A2,2 0 0,0 3,15V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V15A2,2 0 0,0 19,13M8,18H6V16H8V18M11.5,18H9.5V16H11.5V18M15,18H13V16H15V18Z", "mdiWifi": "M12,21L15.6,16.2C14.6,15.45 13.35,15 12,15C10.65,15 9.4,15.45 8.4,16.2L12,21M12,3C7.95,3 4.21,4.34 1.2,6.6L3,9C5.5,7.12 8.62,6 12,6C15.38,6 18.5,7.12 21,9L22.8,6.6C19.79,4.34 16.05,3 12,3M12,9C9.3,9 6.81,9.89 4.8,11.4L6.6,13.8C8.1,12.67 9.97,12 12,12C14.03,12 15.9,12.67 17.4,13.8L19.2,11.4C17.19,9.89 14.7,9 12,9Z", "mdiAlarm": "M12,20A7,7 0 0,1 5,13A7,7 0 0,1 12,6A7,7 0 0,1 19,13A7,7 0 0,1 12,20M12,4A9,9 0 0,0 3,13A9,9 0 0,0 12,22A9,9 0 0,0 21,13A9,9 0 0,0 12,4M12.5,8H11V14L15.75,16.85L16.5,15.62L12.5,13.25V8M7.88,3.39L6.6,1.86L2,5.71L3.29,7.24L7.88,3.39M22,5.72L17.4,1.86L16.11,3.39L20.71,7.25L22,5.72Z", "mdiTimer": "M19.03 7.39L20.45 5.97C20 5.46 19.55 5 19.04 4.56L17.62 6C16.07 4.74 14.12 4 12 4C7.03 4 3 8.03 3 13S7.03 22 12 22C17 22 21 17.97 21 13C21 10.88 20.26 8.93 19.03 7.39M13 14H11V7H13V14M15 1H9V3H15V1Z", "mdiWeatherSunsetDown": "M3,12H7A5,5 0 0,1 12,7A5,5 0 0,1 17,12H21A1,1 0 0,1 22,13A1,1 0 0,1 21,14H3A1,1 0 0,1 2,13A1,1 0 0,1 3,12M15,12A3,3 0 0,0 12,9A3,3 0 0,0 9,12H15M12,2L14.39,5.42C13.65,5.15 12.84,5 12,5C11.16,5 10.35,5.15 9.61,5.42L12,2M3.34,7L7.5,6.65C6.9,7.16 6.36,7.78 5.94,8.5C5.5,9.24 5.25,10 5.11,10.79L3.34,7M20.65,7L18.88,10.79C18.74,10 18.47,9.23 18.05,8.5C17.63,7.78 17.1,7.15 16.5,6.64L20.65,7M12.71,20.71L15.82,17.6C16.21,17.21 16.21,16.57 15.82,16.18C15.43,15.79 14.8,15.79 14.41,16.18L12,18.59L9.59,16.18C9.2,15.79 8.57,15.79 8.18,16.18C7.79,16.57 7.79,17.21 8.18,17.6L11.29,20.71C11.5,20.9 11.74,21 12,21C12.26,21 12.5,20.9 12.71,20.71Z", "mdiWeatherSunsetUp": "M3,12H7A5,5 0 0,1 12,7A5,5 0 0,1 17,12H21A1,1 0 0,1 22,13A1,1 0 0,1 21,14H3A1,1 0 0,1 2,13A1,1 0 0,1 3,12M15,12A3,3 0 0,0 12,9A3,3 0 0,0 9,12H15M12,2L14.39,5.42C13.65,5.15 12.84,5 12,5C11.16,5 10.35,5.15 9.61,5.42L12,2M3.34,7L7.5,6.65C6.9,7.16 6.36,7.78 5.94,8.5C5.5,9.24 5.25,10 5.11,10.79L3.34,7M20.65,7L18.88,10.79C18.74,10 18.47,9.23 18.05,8.5C17.63,7.78 17.1,7.15 16.5,6.64L20.65,7M12.71,16.3L15.82,19.41C16.21,19.8 16.21,20.43 15.82,20.82C15.43,21.21 14.8,21.21 14.41,20.82L12,18.41L9.59,20.82C9.2,21.21 8.57,21.21 8.18,20.82C7.79,20.43 7.79,19.8 8.18,19.41L11.29,16.3C11.5,16.1 11.74,16 12,16C12.26,16 12.5,16.1 12.71,16.3Z" };
var CATEGORIES = { "Licht": ["mdiLightbulb", "mdiLightbulbOutline", "mdiLightbulbOn", "mdiLightbulbOnOutline", "mdiLightbulbOff", "mdiLightbulbOffOutline", "mdiLightbulbGroup", "mdiCeilingLight", "mdiFloorLamp", "mdiDeskLamp", "mdiLedStrip", "mdiLedStripVariant", "mdiLightSwitch", "mdiTrackLight", "mdiWallSconce", "mdiChandelier", "mdiStringLights", "mdiSpotlight", "mdiOutdoorLamp", "mdiBrightness5", "mdiBrightness6", "mdiBrightness7", "mdiBrightnessPercent", "mdiWhiteBalanceSunny", "mdiWeatherNight", "mdiPalette", "mdiInvertColors", "mdiCandle"], "Steuerung": ["mdiPower", "mdiPowerOn", "mdiPowerOff", "mdiPowerStandby", "mdiPowerCycle", "mdiPowerPlug", "mdiPowerPlugOff", "mdiToggleSwitch", "mdiToggleSwitchOff", "mdiPlay", "mdiPause", "mdiStop", "mdiPlayPause", "mdiSkipNext", "mdiSkipPrevious", "mdiVolumeHigh", "mdiVolumeMedium", "mdiVolumeOff", "mdiVolumePlus", "mdiVolumeMinus", "mdiPlus", "mdiMinus", "mdiChevronUp", "mdiChevronDown", "mdiChevronDoubleUp", "mdiChevronDoubleDown", "mdiArrowUp", "mdiArrowDown", "mdiArrowUpBold", "mdiArrowDownBold", "mdiRestart", "mdiRefresh", "mdiCircleOutline", "mdiCircle", "mdiCheck", "mdiClose", "mdiDotsHorizontal", "mdiTuneVertical", "mdiGestureTap", "mdiGestureDoubleTap", "mdiGestureTapHold"], "R\xE4ume": ["mdiSofa", "mdiSofaOutline", "mdiBed", "mdiBedKing", "mdiBedOutline", "mdiCountertop", "mdiFridge", "mdiFridgeOutline", "mdiShower", "mdiShowerHead", "mdiToilet", "mdiStairs", "mdiDoor", "mdiDoorOpen", "mdiDoorClosed", "mdiGarage", "mdiGarageOpen", "mdiHome", "mdiHomeOutline", "mdiHomeVariant", "mdiStove", "mdiWardrobe", "mdiDesk", "mdiTable", "mdiTableFurniture", "mdiBalcony", "mdiHomeFloor1", "mdiHomeFloor0", "mdiStairsUp", "mdiStairsDown", "mdiMirror", "mdiFlowerTulip"], "Klima & Rollladen": ["mdiBlindsHorizontal", "mdiBlindsHorizontalClosed", "mdiBlinds", "mdiBlindsOpen", "mdiWindowShutter", "mdiWindowShutterOpen", "mdiWindowShutterAlert", "mdiCurtains", "mdiCurtainsClosed", "mdiRollerShade", "mdiRollerShadeClosed", "mdiWindowOpen", "mdiWindowClosed", "mdiThermometer", "mdiThermometerLow", "mdiThermometerHigh", "mdiRadiator", "mdiRadiatorOff", "mdiFan", "mdiFanOff", "mdiAirConditioner", "mdiAirFilter", "mdiAirPurifier", "mdiSnowflake", "mdiFire", "mdiWeatherSunny", "mdiWaterPercent", "mdiHeatWave"], "Medien & Szenen": ["mdiTelevision", "mdiTelevisionClassic", "mdiSpeaker", "mdiSpeakerMultiple", "mdiMusic", "mdiMusicNote", "mdiMovieOpen", "mdiMovie", "mdiCoffee", "mdiCoffeeMaker", "mdiSilverwareForkKnife", "mdiPartyPopper", "mdiBookOpenPageVariant", "mdiSleep", "mdiRun", "mdiAccountGroup", "mdiGamepadVariant", "mdiRadio", "mdiPodcast", "mdiMicrophone", "mdiProjector", "mdiProjectorScreen", "mdiGlassCocktail", "mdiPineTree", "mdiPlaylistPlay"], "Ger\xE4te & Sicherheit": ["mdiBell", "mdiBellOff", "mdiBellRing", "mdiLock", "mdiLockOpenVariant", "mdiShieldHome", "mdiShieldCheck", "mdiShieldLock", "mdiRobotVacuum", "mdiWashingMachine", "mdiDishwasher", "mdiWater", "mdiWaterOff", "mdiWateringCan", "mdiFlower", "mdiLeaf", "mdiCarElectric", "mdiEvStation", "mdiBatteryCharging", "mdiSolarPower", "mdiCctv", "mdiDoorbell", "mdiKey", "mdiPrinter", "mdiServer", "mdiRouterWireless", "mdiWifi", "mdiAlarm", "mdiTimer", "mdiWeatherSunsetDown", "mdiWeatherSunsetUp"] };

// app/src/palette.js
var PALETTE = [
  ["Jade White", "#FFFFFF"],
  ["Beige", "#F7E6DE"],
  ["Gold", "#E4BD68"],
  ["Silver", "#A6A9AA"],
  ["Gray", "#8E9089"],
  ["Bronze", "#847D48"],
  ["Brown", "#9D432C"],
  ["Cocoa Brown", "#6F5034"],
  ["Maroon Red", "#9D2235"],
  ["Red", "#C12E1F"],
  ["Magenta", "#EC008C"],
  ["Pink", "#F55A74"],
  ["Hot Pink", "#F5547C"],
  ["Orange", "#FF6A13"],
  ["Pumpkin Orange", "#FF9016"],
  ["Sunflower Yellow", "#FEC600"],
  ["Yellow", "#F4EE2A"],
  ["Bright Green", "#BECF00"],
  ["Bambu Green", "#00AE42"],
  ["Mistletoe Green", "#3F8E43"],
  ["Turquoise", "#00B1B7"],
  ["Cyan", "#0086D6"],
  ["Blue", "#0A2989"],
  ["Cobalt Blue", "#0056B8"],
  ["Purple", "#5E43B7"],
  ["Indigo Purple", "#482960"],
  ["Blue Gray", "#5B6579"],
  ["Light Gray", "#D1D3D5"],
  ["Dark Gray", "#545454"],
  ["Black", "#000000"]
];

// app/lib/font-data.js
var FONT = { "upm": 1e3, "cap": 688, "glyphs": { "0": { "d": "M515.1 344.2Q515.1 169.9 455.3 80.1Q395.5 -9.8 275.9 -9.8Q39.6 -9.8 39.6 344.2Q39.6 467.8 65.4 545.9Q91.3 624 143.1 661.1Q194.8 698.2 279.8 698.2Q401.9 698.2 458.5 609.9Q515.1 521.5 515.1 344.2ZM377.4 344.2Q377.4 439.5 368.2 492.2Q358.9 544.9 338.4 567.9Q317.9 590.8 278.8 590.8Q237.3 590.8 216.1 567.6Q194.8 544.4 185.8 491.9Q176.8 439.5 176.8 344.2Q176.8 250 186.3 197Q195.8 144 216.6 121.1Q237.3 98.1 276.9 98.1Q315.9 98.1 337.2 122.3Q358.4 146.5 367.9 199.7Q377.4 252.9 377.4 344.2Z", "w": 556.2 }, "1": { "d": "M63 0V102.1H233.4V571.3L68.4 468.3V576.2L240.7 688H370.6V102.1H528.3V0Z", "w": 556.2 }, "2": { "d": "M34.7 0V95.2Q61.5 154.3 111.1 210.4Q160.6 266.6 235.8 327.6Q308.1 386.2 337.2 424.3Q366.2 462.4 366.2 499Q366.2 588.9 275.9 588.9Q231.9 588.9 208.7 565.2Q185.5 541.5 178.7 494.1L40.5 502Q52.2 597.7 112.1 647.9Q171.9 698.2 274.9 698.2Q386.2 698.2 445.8 647.5Q505.4 596.7 505.4 504.9Q505.4 456.5 486.3 417.5Q467.3 378.4 437.5 345.5Q407.7 312.5 371.3 283.7Q335 254.9 300.8 227.5Q266.6 200.2 238.5 172.4Q210.4 144.5 196.8 112.8H516.1V0Z", "w": 556.2 }, "3": { "d": "M520 190.9Q520 94.2 456.5 41.5Q393.1 -11.2 275.9 -11.2Q165 -11.2 99.6 39.8Q34.2 90.8 22.9 187L162.6 199.2Q175.8 100.1 275.4 100.1Q324.7 100.1 352.1 124.5Q379.4 148.9 379.4 199.2Q379.4 245.1 346.2 269.5Q313 293.9 247.6 293.9H199.7V404.8H244.6Q303.7 404.8 333.5 429Q363.3 453.1 363.3 498Q363.3 540.5 339.6 564.7Q315.9 588.9 270.5 588.9Q228 588.9 201.9 565.4Q175.8 542 171.9 499L34.7 508.8Q45.4 597.7 108.4 647.9Q171.4 698.2 272.9 698.2Q380.9 698.2 441.7 649.7Q502.4 601.1 502.4 515.1Q502.4 450.7 464.6 409.2Q426.8 367.7 355.5 354V352.1Q434.6 342.8 477.3 300Q520 257.3 520 190.9Z", "w": 556.2 }, "4": { "d": "M459 140.1V0H328.1V140.1H15.1V243.2L305.7 688H459V242.2H550.8V140.1ZM328.1 467.3Q328.1 493.7 329.8 524.4Q331.5 555.2 332.5 564Q319.8 536.6 286.6 484.9L127 242.2H328.1Z", "w": 556.2 }, "5": { "d": "M528.3 229Q528.3 119.6 460.2 54.9Q392.1 -9.8 273.4 -9.8Q169.9 -9.8 107.7 36.9Q45.4 83.5 30.8 171.9L168 183.1Q178.7 139.2 206.1 119.1Q233.4 99.1 274.9 99.1Q326.2 99.1 356.7 131.8Q387.2 164.6 387.2 226.1Q387.2 280.3 358.4 312.7Q329.6 345.2 277.8 345.2Q220.7 345.2 184.6 300.8H50.8L74.7 688H488.3V585.9H199.2L188 412.1Q237.8 456.1 312.5 456.1Q410.6 456.1 469.5 395Q528.3 334 528.3 229Z", "w": 556.2 }, "6": { "d": "M520 225.1Q520 115.2 458.5 52.7Q397 -9.8 288.6 -9.8Q167 -9.8 101.8 75.4Q36.6 160.6 36.6 328.1Q36.6 512.2 102.8 605.2Q168.9 698.2 292 698.2Q379.4 698.2 429.9 659.7Q480.5 621.1 501.5 540L372.1 522Q353.5 589.8 289.1 589.8Q233.9 589.8 202.4 534.7Q170.9 479.5 170.9 367.2Q192.9 403.8 231.9 423.3Q271 442.9 320.3 442.9Q412.6 442.9 466.3 384.3Q520 325.7 520 225.1ZM382.3 221.2Q382.3 279.8 355.2 310.8Q328.1 341.8 280.8 341.8Q235.4 341.8 208 312.7Q180.7 283.7 180.7 235.8Q180.7 175.8 209.2 136.5Q237.8 97.2 284.2 97.2Q330.6 97.2 356.4 130.1Q382.3 163.1 382.3 221.2Z", "w": 556.2 }, "7": { "d": "M512.2 579.1Q465.8 505.9 424.6 437Q383.3 368.2 352.5 298.6Q321.8 229 304 155.5Q286.1 82 286.1 0H143.1Q143.1 85.9 165.5 166.3Q188 246.6 230.5 329.8Q272.9 413.1 384.8 575.2H43V688H512.2Z", "w": 556.2 }, "8": { "d": "M525.4 193.8Q525.4 97.2 461.4 43.7Q397.5 -9.8 278.8 -9.8Q161.1 -9.8 96.4 43.5Q31.7 96.7 31.7 192.9Q31.7 258.8 69.8 304Q107.9 349.1 171.9 359.9V361.8Q116.2 374 82 417Q47.9 460 47.9 516.1Q47.9 600.6 107.7 649.4Q167.5 698.2 276.9 698.2Q388.7 698.2 448.5 650.6Q508.3 603 508.3 515.1Q508.3 459 474.4 416.5Q440.4 374 383.3 362.8V360.8Q449.7 350.1 487.5 306.4Q525.4 262.7 525.4 193.8ZM367.2 507.8Q367.2 556.6 344.7 579.3Q322.3 602.1 276.9 602.1Q188 602.1 188 507.8Q188 409.2 277.8 409.2Q322.8 409.2 345 432.1Q367.2 455.1 367.2 507.8ZM383.3 205.1Q383.3 313 275.9 313Q226.1 313 199.5 284.7Q172.9 256.3 172.9 203.1Q172.9 142.6 199.2 114.7Q225.6 86.9 279.8 86.9Q333 86.9 358.2 114.7Q383.3 142.6 383.3 205.1Z", "w": 556.2 }, "9": { "d": "M519 355Q519 171.9 452.1 81.1Q385.3 -9.8 262.2 -9.8Q171.4 -9.8 119.9 29.1Q68.4 67.9 46.9 151.9L175.8 169.9Q194.8 98.1 263.7 98.1Q321.3 98.1 352.3 153.3Q383.3 208.5 384.3 316.9Q365.7 280.3 323.5 259.5Q281.2 238.8 232.4 238.8Q141.6 238.8 88.1 300.5Q34.7 362.3 34.7 467.8Q34.7 576.2 97.4 637.2Q160.2 698.2 274.9 698.2Q398.4 698.2 458.7 612.5Q519 526.9 519 355ZM374 451.2Q374 515.1 345.9 553Q317.9 590.8 271.5 590.8Q226.1 590.8 200 557.9Q173.8 524.9 173.8 466.8Q173.8 409.7 199.7 375.2Q225.6 340.8 272 340.8Q315.9 340.8 345 370.8Q374 400.9 374 451.2Z", "w": 556.2 }, "A": { "d": "M553.2 0 492.2 175.8H230L168.9 0H24.9L275.9 688H445.8L695.8 0ZM360.8 582 357.9 571.3Q353 553.7 346.2 531.2Q339.4 508.8 262.2 284.2H460L392.1 481.9L371.1 548.3Z", "w": 722.2 }, "B": { "d": "M676.8 196.3Q676.8 102.5 606.4 51.3Q536.1 0 411.1 0H66.9V688H381.8Q507.8 688 572.5 644.3Q637.2 600.6 637.2 515.1Q637.2 456.5 604.7 416.3Q572.3 376 505.9 361.8Q589.4 352.1 633.1 309.3Q676.8 266.6 676.8 196.3ZM492.2 495.6Q492.2 542 462.6 561.5Q433.1 581.1 375 581.1H210.9V410.6H376Q437 410.6 464.6 431.9Q492.2 453.1 492.2 495.6ZM532.2 207.5Q532.2 304.2 393.6 304.2H210.9V106.9H398.9Q468.3 106.9 500.2 132.1Q532.2 157.2 532.2 207.5Z", "w": 722.2 }, "C": { "d": "M388.2 103.5Q518.6 103.5 569.3 234.4L694.8 187Q654.3 87.4 575.9 38.8Q497.6 -9.8 388.2 -9.8Q222.2 -9.8 131.6 84.2Q41 178.2 41 347.2Q41 516.6 128.4 607.4Q215.8 698.2 381.8 698.2Q502.9 698.2 579.1 649.7Q655.3 601.1 686 506.8L559.1 472.2Q543 523.9 495.8 554.4Q448.7 585 384.8 585Q287.1 585 236.6 524.4Q186 463.9 186 347.2Q186 228.5 238 166Q290 103.5 388.2 103.5Z", "w": 722.2 }, "D": { "d": "M680.2 349.1Q680.2 242.7 638.4 163.3Q596.7 84 520.3 42Q443.8 0 345.2 0H66.9V688H315.9Q489.7 688 585 600.3Q680.2 512.7 680.2 349.1ZM535.2 349.1Q535.2 460 477.5 518.3Q419.9 576.7 313 576.7H210.9V111.3H333Q425.8 111.3 480.5 175.3Q535.2 239.3 535.2 349.1Z", "w": 722.2 }, "E": { "d": "M66.9 0V688H607.9V576.7H210.9V403.8H578.1V292.5H210.9V111.3H627.9V0Z", "w": 667 }, "F": { "d": "M210.9 576.7V363.8H563V252.4H210.9V0H66.9V688H574.2V576.7Z", "w": 610.8 }, "G": { "d": "M393.6 103Q449.7 103 502.4 119.4Q555.2 135.7 584 161.1V256.3H416V362.8H715.8V109.9Q661.1 53.7 573.5 22Q485.8 -9.8 389.6 -9.8Q221.7 -9.8 131.3 83.3Q41 176.3 41 347.2Q41 517.1 131.8 607.7Q222.7 698.2 393.1 698.2Q635.3 698.2 701.2 519L568.4 479Q546.9 531.2 501 558.1Q455.1 585 393.1 585Q291.5 585 238.8 523.4Q186 461.9 186 347.2Q186 230.5 240.5 166.7Q294.9 103 393.6 103Z", "w": 777.8 }, "H": { "d": "M510.7 0V294.9H210.9V0H66.9V688H210.9V414.1H510.7V688H654.8V0Z", "w": 722.2 }, "I": { "d": "M66.9 0V688H210.9V0Z", "w": 277.8 }, "J": { "d": "M255.9 -9.8Q148.9 -9.8 91.6 36.6Q34.2 83 15.1 186.5L158.2 207.5Q167 154.3 190.9 128.7Q214.8 103 256.8 103Q299.8 103 322 131.8Q344.2 160.6 344.2 214.4V575.2H207V688H487.8V217.8Q487.8 110.4 426.8 50.3Q365.7 -9.8 255.9 -9.8Z", "w": 556.2 }, "K": { "d": "M543 0 295.9 315.9 210.9 251V0H66.9V688H210.9V376L521 688H689L395 397L712.9 0Z", "w": 722.2 }, "L": { "d": "M66.9 0V688H210.9V111.3H580.1V0Z", "w": 610.8 }, "M": { "d": "M638.2 0V417Q638.2 431.2 638.4 445.3Q638.7 459.5 643.1 566.9Q608.4 435.5 591.8 383.8L467.8 0H365.2L241.2 383.8L189 566.9Q194.8 453.6 194.8 417V0H66.9V688H259.8L382.8 303.2L393.6 266.1L417 173.8L447.8 284.2L574.2 688H766.1V0Z", "w": 833 }, "N": { "d": "M485.8 0 186 529.8Q194.8 452.6 194.8 405.8V0H66.9V688H231.4L535.6 153.8Q526.9 227.5 526.9 288.1V688H654.8V0Z", "w": 722.2 }, "O": { "d": "M735.8 347.2Q735.8 239.7 693.4 158.2Q650.9 76.7 571.8 33.4Q492.7 -9.8 387.2 -9.8Q225.1 -9.8 133.1 85.7Q41 181.2 41 347.2Q41 512.7 132.8 605.5Q224.6 698.2 388.2 698.2Q551.8 698.2 643.8 604.5Q735.8 510.7 735.8 347.2ZM588.9 347.2Q588.9 458.5 536.1 521.7Q483.4 585 388.2 585Q291.5 585 238.8 522.2Q186 459.5 186 347.2Q186 233.9 240 168.7Q293.9 103.5 387.2 103.5Q483.9 103.5 536.4 167Q588.9 230.5 588.9 347.2Z", "w": 777.8 }, "P": { "d": "M632.8 470.2Q632.8 403.8 602.5 351.6Q572.3 299.3 515.9 270.8Q459.5 242.2 381.8 242.2H210.9V0H66.9V688H376Q499.5 688 566.2 631.1Q632.8 574.2 632.8 470.2ZM487.8 467.8Q487.8 576.2 359.9 576.2H210.9V353H363.8Q423.3 353 455.6 382.6Q487.8 412.1 487.8 467.8Z", "w": 667 }, "Q": { "d": "M735.8 347.2Q735.8 209.5 668.2 117.9Q600.6 26.4 480 2Q496.6 -46.4 526.6 -67.9Q556.6 -89.4 610.8 -89.4Q639.6 -89.4 668.9 -84.5L668 -183.1Q606.4 -196.8 549.8 -196.8Q470.2 -196.8 418 -152.3Q365.7 -107.9 334 -4.9Q194.8 8.3 117.9 101.3Q41 194.3 41 347.2Q41 512.7 132.8 605.5Q224.6 698.2 388.2 698.2Q551.8 698.2 643.8 604.5Q735.8 510.7 735.8 347.2ZM588.9 347.2Q588.9 458.5 536.1 521.7Q483.4 585 388.2 585Q291.5 585 238.8 522.2Q186 459.5 186 347.2Q186 233.9 239.7 168.5Q293.5 103 387.2 103Q483.9 103 536.4 166.5Q588.9 230 588.9 347.2Z", "w": 777.8 }, "R": { "d": "M539.6 0 379.9 261.2H210.9V0H66.9V688H410.6Q533.7 688 600.6 635Q667.5 582 667.5 482.9Q667.5 410.6 626.5 358.2Q585.4 305.7 515.6 289.1L701.7 0ZM522.5 477.1Q522.5 576.2 395.5 576.2H210.9V373H399.4Q460 373 491.2 400.4Q522.5 427.7 522.5 477.1Z", "w": 722.2 }, "S": { "d": "M627.9 198.2Q627.9 97.2 553 43.7Q478 -9.8 333 -9.8Q200.7 -9.8 125.5 37.1Q50.3 84 28.8 179.2L168 202.1Q182.1 147.5 223.1 122.8Q264.2 98.1 336.9 98.1Q487.8 98.1 487.8 189.9Q487.8 219.2 470.5 238.3Q453.1 257.3 421.6 270Q390.1 282.7 300.8 300.8Q223.6 318.8 193.4 329.8Q163.1 340.8 138.7 355.7Q114.3 370.6 97.2 391.6Q80.1 412.6 70.6 440.9Q61 469.2 61 505.9Q61 599.1 131.1 648.7Q201.2 698.2 335 698.2Q462.9 698.2 527.1 658.2Q591.3 618.2 609.9 525.9L470.2 506.8Q459.5 551.3 426.5 573.7Q393.6 596.2 332 596.2Q201.2 596.2 201.2 514.2Q201.2 487.3 215.1 470.2Q229 453.1 256.3 441.2Q283.7 429.2 367.2 411.1Q466.3 390.1 509 372.3Q551.8 354.5 576.7 330.8Q601.6 307.1 614.7 274.2Q627.9 241.2 627.9 198.2Z", "w": 667 }, "T": { "d": "M377.4 576.7V0H233.4V576.7H11.2V688H600.1V576.7Z", "w": 610.8 }, "U": { "d": "M353 -9.8Q210.9 -9.8 135.5 59.6Q60.1 128.9 60.1 257.8V688H204.1V269Q204.1 187.5 242.9 145.3Q281.7 103 356.9 103Q434.1 103 475.6 147.2Q517.1 191.4 517.1 273.9V688H661.1V265.1Q661.1 134.3 580.3 62.3Q499.5 -9.8 353 -9.8Z", "w": 722.2 }, "V": { "d": "M407.2 0H261.2L6.8 688H157.2L298.8 246.1Q312 203.1 335 116.2L345.2 158.2L370.1 246.1L511.2 688H660.2Z", "w": 667 }, "W": { "d": "M765.1 0H594.2L501 397.9Q483.9 468.3 472.2 544.9Q460.4 481 453.1 447.5Q445.8 414.1 349.1 0H178.2L1 688H147L246.6 243.7L269 136.2Q282.7 204.1 295.7 265.9Q308.6 327.6 393.1 688H554.2L641.1 321.8Q651.4 280.8 675.8 136.2L688 192.9L713.9 305.2L796.9 688H942.9Z", "w": 943.8 }, "X": { "d": "M506.8 0 334 273.9 161.1 0H8.8L247.1 361.8L28.8 688H181.2L334 444.8L486.8 688H638.2L429.2 361.8L658.2 0Z", "w": 667 }, "Y": { "d": "M405.8 282.2V0H262.2V282.2L17.1 688H168L333 397L500 688H650.9Z", "w": 667 }, "Z": { "d": "M582 0H29.8V102.1L401.9 575.2H66.9V688H562V587.9L189.9 112.8H582Z", "w": 610.8 }, "-": { "d": "M39.1 199.7V318.8H293V199.7Z", "w": 333 }, ".": { "d": "M67.9 0V148.9H209V0Z", "w": 277.8 }, " ": { "d": "", "w": 277.8 }, ":": { "d": "M96.2 367.2V504.9H236.8V367.2ZM96.2 0V137.2H236.8V0Z", "w": 333 }, "/": { "d": "M9.8 -20 151.9 724.6H268.1L128.4 -20Z", "w": 277.8 }, "#": { "d": "M443.8 420.9 410.2 258.8H515.1V186H395L355 0H278.8L317.9 186H168L128.9 0H54.2L92.8 186H17.1V258.8H108.9L143.1 420.9H42V493.2H158.2L199.2 681.2H273.9L233.9 493.2H383.8L424.8 681.2H501L460 493.2H540V420.9ZM219.2 420.9 184.1 258.8H335L369.1 420.9Z", "w": 556.2 } } };

// app/lib/text.js
var cache = /* @__PURE__ */ new Map();
function glyphRings(ch) {
  if (cache.has(ch)) return cache.get(ch);
  const g = FONT.glyphs[ch];
  const r = g && g.d ? flattenPath(g.d, 25) : [];
  cache.set(ch, r);
  return r;
}
function textWidth(str, tracking = 0) {
  let w = 0;
  for (const ch of str) {
    const g = FONT.glyphs[ch] || FONT.glyphs[" "];
    if (g) w += g.w + tracking;
  }
  return w - (str.length ? tracking : 0);
}
function textRings(str, capMM, tracking = 40) {
  const s = capMM / FONT.cap;
  const lines = String(str).split(/\s+/).filter(Boolean);
  if (!lines.length) return { rings: [], polys: [], w: 0, h: 0 };
  const lineGap = capMM * 1.42;
  const rings = [];
  const spans = [];
  lines.forEach((line, li) => {
    const wEm = textWidth(line, tracking);
    let x2 = -wEm / 2;
    const y = -li * (lineGap / s) + (lines.length - 1) * (lineGap / s) / 2;
    for (const ch of line) {
      const g = FONT.glyphs[ch];
      if (!g) continue;
      const start = rings.length;
      for (const r of glyphRings(ch)) {
        const o = new Array(r.length);
        for (let i2 = 0; i2 < r.length; i2 += 2) {
          o[i2] = (r[i2] + x2) * s;
          o[i2 + 1] = (r[i2 + 1] + y) * s;
        }
        rings.push(o);
      }
      if (rings.length > start) spans.push([start, rings.length]);
      x2 += g.w + tracking;
    }
  });
  if (!rings.length) return { rings: [], polys: [], w: 0, h: 0 };
  const bb = ringsBBox(rings);
  const blockH = (lines.length - 1) * lineGap + capMM;
  const dx = -(bb.x0 + bb.w / 2), dy = -(bb.y0 + bb.h / 2);
  for (const r of rings) for (let i2 = 0; i2 < r.length; i2 += 2) {
    r[i2] += dx;
    r[i2 + 1] += dy;
  }
  const polys = [];
  for (const [a, b] of spans) polys.push(...groupRings(rings.slice(a, b)));
  const bb2 = ringsBBox(rings);
  return { rings, polys, w: bb2.w, h: Math.max(bb2.h, blockH) };
}
var SUPPORTED = Object.keys(FONT.glyphs).join("");

// app/src/main.js
var NOMINAL = { w: 42.5, h: 85.2, r: 4 };
var MDI_URL = "https://cdn.jsdelivr.net/npm/@mdi/js@7.4.47/mdi.js";
var defaults = () => ({
  style: { iconSize: 11, rowGap: 15, offsetY: 0, offsetX: 0, markerSize: 1.3, markerGap: 2.2, depth: 0.4 },
  align: "bottom",
  autofit: true,
  view: "face",
  labelStyle: { cap: 3, filament: 2, depth: 0.4, side: "front" },
  labels: [{ text: "", x: 0, y: 0 }],
  filaments: ["#FFFFFF", "#A4AAAC"],
  markerFilament: 0,
  zonesPerButton: 1,
  zones: [
    { rows: [
      { icon: { n: "mdiLightbulbOn" }, marker: "tap1", filament: 2 },
      { icon: { n: "mdiBrightness6" }, marker: "tap2", filament: 2 },
      { icon: { n: "mdiWeatherNight" }, marker: "hold", filament: 2 }
    ] },
    { rows: [
      { icon: { n: "mdiSofa" }, marker: "tap1", filament: 2 },
      { icon: { n: "mdiTelevision" }, marker: "tap2", filament: 2 },
      { icon: { n: "mdiPowerPlugOff" }, marker: "hold", filament: 2 }
    ] }
  ],
  swap: false
});
var newZone = (i2) => ({ rows: [{ icon: null, marker: "none", filament: 2 }] });
function labelCount() {
  return Math.max(1, Math.min(state.labels.length, state.zonesPerButton || 1));
}
function fitLabels(n) {
  while (state.labels.length < n) state.labels.push({ text: "", x: 0, y: 0 });
}
function fitZones(perButton) {
  const was = Math.max(1, state.zonesPerButton || 1);
  if (perButton === was) return;
  const old = state.zones;
  const out = [];
  for (let col = 0; col < 2; col++)
    for (let i2 = 0; i2 < perButton; i2++) {
      const prev = i2 < was ? old[col * was + i2] : null;
      out.push(prev || newZone(out.length));
    }
  state.zones = out;
  state.zonesPerButton = perButton;
}
var state = defaults();
var project = null;
var MDI = null;
var mdiFailed = false;
var ringCache = /* @__PURE__ */ new Map();
var $ = (s) => document.querySelector(s);
var lumOf = (c) => {
  const h = String(c).replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((x2) => x2 + x2).join("") : h, 16) || 0;
  return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
};
var el = (t, cls, txt) => {
  const e = document.createElement(t);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  return e;
};
function save() {
  try {
    localStorage.setItem("bilresa-v2", JSON.stringify(state));
  } catch (e) {
  }
}
function restore() {
  try {
    const s = JSON.parse(localStorage.getItem("bilresa-v2") || "null");
    if (s && (s.zones || s.sides)) {
      state = Object.assign(defaults(), s);
      state.style = Object.assign(defaults().style, s.style || {});
      if (!Array.isArray(state.filaments) || state.filaments.length < 2) state.filaments = defaults().filaments;
      if (!s.align) {
        state.align = "bottom";
        state.style.offsetY = 0;
      }
      if (!s.zones && s.sides) {
        state.zones = s.sides;
        state.zonesPerButton = 1;
      }
      if (!state.zonesPerButton) state.zonesPerButton = Math.max(1, state.zones.length / 2);
      state.labelStyle = Object.assign(defaults().labelStyle, s.labelStyle || {});
      if (!Array.isArray(state.labels) || !state.labels.length) {
        const old = s.label;
        state.labels = [old ? { text: old.text || "", x: old.x || 0, y: old.y || 0 } : { text: "", x: 0, y: 0 }];
        if (old) state.labelStyle = Object.assign(state.labelStyle, { cap: old.cap, filament: old.filament, side: old.side });
      }
      state.zones.forEach((z) => (z.rows || (z.rows = [])).forEach((r) => {
        if (!r.filament) r.filament = 2;
      }));
    }
  } catch (e) {
  }
}
function iconPath(ref) {
  if (!ref) return null;
  if (ref.svg) return null;
  return MDI && MDI[ref.n] || CURATED[ref.n] || null;
}
function iconRings(ref) {
  if (!ref) return null;
  const key = ref.svg ? "c:" + ref.id : "m:" + ref.n;
  if (ringCache.has(key)) return ringCache.get(key);
  let rings = null;
  if (ref.svg) rings = svgToRings(ref.svg, 0.02).rings;
  else {
    const d = iconPath(ref);
    if (d) rings = flattenPath(d, 0.02);
  }
  const r = rings && rings.length ? { rings } : null;
  if (r || ref.svg || MDI || mdiFailed) ringCache.set(key, r);
  return r;
}
function missingIcons() {
  const out = [];
  for (const z of state.zones || [])
    for (const row of z.rows || [])
      if (row.icon && !row.icon.svg && !iconPath(row.icon)) out.push(row.icon.n);
  return out;
}
function rowLabel(row) {
  if (row.icon) return iconLabel(row.icon);
  return row.marker && row.marker !== "none" ? "marker only" : "Placeholder \xB7 keeps the slot";
}
function iconLabel(ref) {
  if (!ref) return "no icon";
  if (ref.svg) return ref.name || "custom SVG";
  return ref.n.replace(/^mdi/, "").replace(/([a-z0-9])([A-Z])/g, "$1 $2");
}
function iconSvgMarkup(ref, size) {
  if (!ref) return `<svg viewBox="0 0 24 24" width="${size}" height="${size}"></svg>`;
  if (ref.svg) {
    const r = iconRings(ref);
    if (!r) return "";
    const bb = ringsBBox(r.rings);
    const d2 = r.rings.map((p) => {
      let s = "M";
      for (let i2 = 0; i2 < p.length; i2 += 2) s += (i2 ? "L" : "") + p[i2].toFixed(2) + " " + p[i2 + 1].toFixed(2);
      return s + "Z";
    }).join("");
    return `<svg viewBox="${bb.x0} ${bb.y0} ${bb.w} ${bb.h}" width="${size}" height="${size}"><path d="${d2}" fill="currentColor" fill-rule="evenodd"/></svg>`;
  }
  const d = iconPath(ref);
  return d ? `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><path d="${d}" fill="currentColor"/></svg>` : "";
}
async function loadMdi(btn) {
  if (MDI) return true;
  if (btn) {
    btn.disabled = true;
    btn.textContent = "loading \u2026";
  }
  try {
    const mod = await Promise.race([
      import(
        /* @vite-ignore */
        MDI_URL
      ),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 2e4))
    ]);
    MDI = {};
    for (const k of Object.keys(mod)) if (k.startsWith("mdi") && typeof mod[k] === "string") MDI[k] = mod[k];
    for (const [k, v] of [...ringCache]) if (!v) ringCache.delete(k);
    return true;
  } catch (e) {
    mdiFailed = true;
    return false;
  }
}
function buttonOrder() {
  return state.swap ? [1, 0] : [0, 1];
}
function nominalOutline(rightColumn) {
  const { w, h, r } = NOMINAL, pts = [];
  const sx = rightColumn ? 1 : -1;
  pts.push([-sx * w / 2, -h / 2], [-sx * w / 2, h / 2]);
  for (let k = 8; k >= 0; k--) {
    const a = Math.PI / 2 * (k / 8);
    pts.push([sx * (w / 2 - r + r * Math.cos(a)), h / 2 - r + r * Math.sin(a)]);
  }
  for (let k = 0; k <= 8; k++) {
    const a = -Math.PI / 2 * (k / 8);
    pts.push([sx * (w / 2 - r + r * Math.cos(a)), -h / 2 + r + r * Math.sin(a)]);
  }
  return pts;
}
function zoneList() {
  const out = [];
  const perCol = Math.max(1, state.zonesPerButton);
  for (let col = 0; col < 2; col++) {
    const b = project ? project.buttons[buttonOrder()[col]] : null;
    const w = b ? b.width : NOMINAL.w, h = b ? b.height : NOMINAL.h;
    const outlines = b ? b.outlines : [nominalOutline(col === 1)];
    const n = b ? b.zones.length : perCol;
    for (let i2 = 0; i2 < n; i2++) {
      const z = b ? b.zones[i2] : null;
      out.push({
        col,
        index: i2,
        zonesInCol: n,
        zone: z,
        button: b,
        w,
        h,
        outlines,
        bandH: z ? z.bandH : h / n,
        bandCY: z ? z.bandCY : h / 2 - (i2 + 0.5) * (h / n),
        outerSide: col === 0 ? -1 : 1
      });
    }
  }
  return out;
}
function zoneTitle(g, total) {
  const side = g.col === 0 ? "Left" : "Right";
  if (g.zonesInCol < 2) return side + " button";
  return side + " \xB7 " + (g.index === 0 ? "top" : g.index === g.zonesInCol - 1 ? "bottom" : "middle " + g.index);
}
function composeZone(g, i2) {
  const cfg = state.zones[i2] || { rows: [] };
  const rows = cfg.rows.map((r) => ({ icon: iconRings(r.icon), marker: r.marker, filament: r.filament || 2 }));
  const res = composeButton({
    rows,
    ...state.style,
    markerFilament: state.markerFilament,
    align: state.align,
    autofit: state.autofit !== false,
    faceH: g.bandH,
    zoneCY: g.bandCY,
    outerSide: g.outerSide
  });
  return { ...res, geom: g };
}
var hmCache = /* @__PURE__ */ new WeakMap();
function heightMapFor(base, side) {
  side = side || state.labelStyle.side || "front";
  let per = hmCache.get(base);
  if (!per) {
    per = {};
    hmCache.set(base, per);
  }
  if (!per[side]) per[side] = buildHeightMap(base, 0.5, side);
  return per[side];
}
function labelBand(base, i2) {
  const n = labelCount();
  if (n < 2) return [-Infinity, Infinity];
  const h = base.y1 - base.y0, lo = base.y0 + (n - 1 - i2) * (h / n);
  return [lo, lo + h / n];
}
function autoPlace(i2) {
  const base = project && project.bases && project.bases[0];
  const lab = base ? labelOn(base, i2) : null;
  if (!base || !lab) return false;
  const hm = heightMapFor(base);
  const [lo, hi] = labelBand(base, i2);
  const spot = findSpot(hm, lab.w, lab.h, state.labelStyle.side, lo, hi) || findSpot(hm, lab.w, lab.h, state.labelStyle.side);
  if (!spot) return false;
  const snap = (v) => Math.round(v * 2) / 2;
  const ok = (x2, y) => areaUnder(hm, x2, y, lab.w + 1.2, lab.h + 1.2).cover > 0.995;
  const L = state.labels[i2];
  L.x = ok(snap(spot.x), snap(spot.y)) ? snap(spot.x) : spot.x;
  L.y = ok(L.x, snap(spot.y)) ? snap(spot.y) : spot.y;
  return true;
}
function labelOn(base, i2) {
  const L = state.labels[i2];
  const S = state.labelStyle;
  if (!L) return null;
  const txt = (L.text || "").toUpperCase();
  if (!txt.trim()) return null;
  const t = textRings(txt, S.cap);
  if (!t.rings.length) return null;
  const mir = S.side === "back" ? -1 : 1;
  const place = (r) => {
    const o = new Array(r.length);
    for (let k = 0; k < r.length; k += 2) {
      o[k] = mir * r[k] + L.x;
      o[k + 1] = r[k + 1] + L.y;
    }
    return o;
  };
  const rings = t.rings.map(place);
  const polys = t.polys.map((p) => ({ outer: place(p.outer), holes: p.holes.map(place) }));
  let z = null, cover = 1;
  const hm = base ? heightMapFor(base) : null;
  if (hm) {
    const a2 = areaUnder(hm, L.x, L.y, t.w + 1.2, t.h + 1.2);
    z = a2.z;
    cover = a2.cover;
  }
  return { rings, polys, w: t.w, h: t.h, z, cover, index: i2 };
}
function allLabels(base) {
  const out = [];
  for (let i2 = 0; i2 < labelCount(); i2++) {
    const l = labelOn(base, i2);
    if (l) out.push(l);
  }
  return out;
}
function drawPreview() {
  const cv = $("#preview"), ctx = cv.getContext("2d");
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  const wrap = cv.parentElement;
  const cssW = wrap.clientWidth, cssH = wrap.clientHeight;
  if (!cssW || !cssH) return;
  cv.width = Math.round(cssW * dpr);
  cv.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  if (state.view === "base") {
    drawBasePreview(ctx, cssW, cssH);
    return;
  }
  const gs = zoneList();
  const sides = gs.map(composeZone);
  const BW = gs[0].w, BH = gs[0].h, SEAM = 1.2;
  const totalW = BW * 2 + SEAM, totalH = BH;
  const pad = 18;
  const s = Math.min((cssW - 2 * pad) / (totalW + 6), (cssH - 2 * pad) / (totalH + 6));
  const ox = cssW / 2, oy = cssH / 2;
  const fil = state.filaments;
  const faceFill = fil[0] || "#ffffff";
  const lum = (c) => {
    const h = c.replace("#", "");
    const n = parseInt(h.length === 3 ? h.split("").map((x2) => x2 + x2).join("") : h, 16);
    return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
  };
  const faceEdge = lum(faceFill) > 0.55 ? "rgba(0,0,0,.22)" : "rgba(255,255,255,.28)";
  ctx.save();
  ctx.fillStyle = lum(faceFill) > 0.55 ? "#e6e4df" : "#3a3a3e";
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.shadowColor = "rgba(0,0,0,.22)";
  ctx.shadowBlur = 16 * s / 6;
  ctx.shadowOffsetY = 5 * s / 6;
  for (let col = 0; col < 2; col++) {
    const g = gs.find((z) => z.col === col) || gs[0];
    const cxMM = col === 0 ? -(BW + SEAM) / 2 : (BW + SEAM) / 2;
    const X = (x2) => ox + (cxMM + x2) * s;
    const Y = (y) => oy - y * s;
    ctx.beginPath();
    for (const loop of g.outlines) {
      loop.forEach(([px, py], k) => k ? ctx.lineTo(X(px), Y(py)) : ctx.moveTo(X(px), Y(py)));
      ctx.closePath();
    }
    ctx.fillStyle = faceFill;
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = faceEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    if (g.zonesInCol > 1 && g.outlines.length < g.zonesInCol) {
      ctx.strokeStyle = faceEdge;
      ctx.lineWidth = 1;
      for (let k = 1; k < g.zonesInCol; k++) {
        const yy = g.h / 2 - k * (g.h / g.zonesInCol);
        ctx.beginPath();
        ctx.moveTo(X(-g.w / 2), Y(yy));
        ctx.lineTo(X(g.w / 2), Y(yy));
        ctx.stroke();
      }
    }
    ctx.shadowColor = "rgba(0,0,0,.22)";
  }
  sides.forEach((side) => {
    const cxMM = side.geom.col === 0 ? -(BW + SEAM) / 2 : (BW + SEAM) / 2;
    const X = (x2) => ox + (cxMM + x2) * s;
    const Y = (y) => oy - y * s;
    ctx.shadowColor = "transparent";
    for (const group of side.groups) {
      ctx.fillStyle = fil[(group.filament || 2) - 1] || "#808080";
      ctx.beginPath();
      for (const r of group.rings) {
        for (let k = 0; k < r.length; k += 2) k ? ctx.lineTo(X(r[k]), Y(r[k + 1])) : ctx.moveTo(X(r[k]), Y(r[k + 1]));
        ctx.closePath();
      }
      ctx.fill("evenodd");
    }
  });
  ctx.restore();
  const msgs = [];
  for (let col = 0; col < 2; col++) {
    const all = sides.filter((x2) => x2.geom.col === col).flatMap((x2) => x2.groups);
    const g = gs.find((z) => z.col === col);
    if (g && checkBounds(all, g.w, g.h, 2)) {
      msgs.push("\u26A0 Part of the layout sits outside the button face.");
      break;
    }
  }
  const miss = missingIcons();
  if (miss.length) msgs.push(mdiFailed ? `\u26A0 ${miss.length} icon${miss.length > 1 ? "s" : ""} could not be loaded - the full icon library is unreachable.` : `\u2026 loading ${miss.length} icon${miss.length > 1 ? "s" : ""}`);
  const w = [.../* @__PURE__ */ new Set([...sides[0].warnings, ...sides[1].warnings])];
  msgs.push(...w.map((t) => "\u26A0 " + t));
  const box = $("#previewMsg");
  box.textContent = msgs.join("  ");
  box.style.display = msgs.length ? "block" : "none";
}
function drawBasePreview(ctx, cssW, cssH) {
  const base = project && project.bases && project.bases[0];
  const fil = state.filaments;
  ctx.fillStyle = "#e6e4df";
  ctx.fillRect(0, 0, cssW, cssH);
  if (!base) {
    ctx.fillStyle = "#8a8a8f";
    ctx.font = "13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Load a 3MF to see the base plate.", cssW / 2, cssH / 2);
    ctx.textAlign = "start";
    return;
  }
  const pad = 16;
  const back = state.labelStyle.side === "back";
  const bw = base.x1 - base.x0, bh = base.y1 - base.y0;
  const s = Math.min((cssW - 2 * pad) / bw, (cssH - 2 * pad) / bh);
  const mir = back ? -1 : 1;
  const X = (x2) => cssW / 2 + mir * (x2 - (base.x0 + bw / 2)) * s;
  const Y = (y) => cssH / 2 - (y - (base.y0 + bh / 2)) * s;
  const V = base.verts, T = base.tris, zr = base.z1 - base.z0 || 1;
  const order = [];
  for (let i2 = 0; i2 < T.length; i2 += 3) {
    const a = T[i2] * 3, b = T[i2 + 1] * 3, c = T[i2 + 2] * 3;
    const nz = (V[b] - V[a]) * (V[c + 1] - V[a + 1]) - (V[b + 1] - V[a + 1]) * (V[c] - V[a]);
    if (back ? nz >= 0 : nz <= 0) continue;
    order.push([(V[a + 2] + V[b + 2] + V[c + 2]) / 3, a, b, c]);
  }
  order.sort((p, q) => back ? q[0] - p[0] : p[0] - q[0]);
  for (const [z, a, b, c] of order) {
    const u0 = (z - base.z0) / zr, u = back ? 1 - u0 : u0, g = Math.round(150 + 85 * u);
    ctx.fillStyle = `rgb(${g},${g},${Math.min(255, g + 4)})`;
    ctx.beginPath();
    ctx.moveTo(X(V[a]), Y(V[a + 1]));
    ctx.lineTo(X(V[b]), Y(V[b + 1]));
    ctx.lineTo(X(V[c]), Y(V[c + 1]));
    ctx.closePath();
    ctx.fill();
  }
  const labs = allLabels(base);
  for (const lab of labs) {
    const L = state.labels[lab.index];
    ctx.fillStyle = fil[(state.labelStyle.filament || 2) - 1] || "#111";
    ctx.beginPath();
    for (const r of lab.rings) {
      for (let k = 0; k < r.length; k += 2) k ? ctx.lineTo(X(r[k]), Y(r[k + 1])) : ctx.moveTo(X(r[k]), Y(r[k + 1]));
      ctx.closePath();
    }
    ctx.fill("evenodd");
    if (lumOf(fil[(state.labelStyle.filament || 2) - 1] || "#111") > 0.5) {
      ctx.strokeStyle = "rgba(0,0,0,.45)";
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.strokeStyle = lab.cover > 0.95 ? "rgba(31,111,79,.75)" : "rgba(192,57,43,.8)";
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1;
    const ax = X(L.x - lab.w / 2 - 0.6), bx = X(L.x + lab.w / 2 + 0.6);
    ctx.strokeRect(Math.min(ax, bx), Y(L.y + lab.h / 2 + 0.6), Math.abs(bx - ax), (lab.h + 1.2) * s);
    ctx.setLineDash([]);
  }
  const box = $("#previewMsg");
  const msgs = [];
  if (labs.some((l) => l.cover < 0.95)) msgs.push("\u26A0 A code does not sit on one flat area \u2014 move it or make it smaller.");
  if (state.labelStyle.cap < 2.4 && labs.length) msgs.push("\u26A0 Below about 2.4 mm the strokes get thinner than one extrusion.");
  if (project.bases.length > 1) msgs.push("The code goes on all " + project.bases.length + " base plates in this file.");
  box.textContent = msgs.join("  ");
  box.style.display = msgs.length ? "block" : "none";
}
function renderRows() {
  const host = $("#zonepanels");
  host.textContent = "";
  const gs = zoneList();
  const order = gs.map((g, i2) => i2).sort((a, b) => gs[a].index - gs[b].index || gs[a].col - gs[b].col);
  order.forEach((i2) => {
    const g = gs[i2];
    const cfg = state.zones[i2] || (state.zones[i2] = newZone(i2));
    const card = el("section", "card side zonecard");
    const h = el("h3");
    h.append(el("span", "zt", zoneTitle(g, gs.length)), el("span", null, "top = first"));
    card.appendChild(h);
    cfg.rows.forEach((row, ri) => {
      const r = el("div", "row");
      const ib = el("button", "iconbtn");
      ib.innerHTML = iconSvgMarkup(row.icon, 26) || '<span class="ph">+</span>';
      if (!row.icon) ib.classList.add("empty");
      ib.title = row.icon ? iconLabel(row.icon) : "Choose icon";
      ib.onclick = () => openPicker(i2, ri);
      r.appendChild(ib);
      const info = el("div", "rowinfo");
      const nm = el("span", "rowname", rowLabel(row));
      if (!row.icon) nm.classList.add("ph");
      info.appendChild(nm);
      const sel = el("select", "marker");
      [["none", "no marker"], ["tap1", "single press  \xB7"], ["tap2", "double press  \xB7 \xB7"], ["tap3", "triple press  \xB7 \xB7 \xB7"], ["hold", "long press  \u2014"]].forEach(([v, t]) => {
        const o = el("option", null, t);
        o.value = v;
        if (row.marker === v) o.selected = true;
        sel.appendChild(o);
      });
      sel.onchange = () => {
        row.marker = sel.value;
        update();
      };
      const ctrls = el("div", "ctrls");
      ctrls.appendChild(sel);
      const chip = el("button", "chip");
      const f = row.filament || 2;
      chip.style.background = state.filaments[f - 1] || "#888";
      chip.textContent = f;
      chip.title = "Filament " + f + " - click to change";
      chip.classList.toggle("light", lumOf(state.filaments[f - 1] || "#888") > 0.6);
      chip.onclick = () => {
        row.filament = (row.filament || 2) % state.filaments.length + 1;
        update();
      };
      ctrls.appendChild(chip);
      info.appendChild(ctrls);
      r.appendChild(info);
      const acts = el("div", "rowacts");
      const up = el("button", "mini", "\u2191");
      up.title = "move up";
      up.disabled = ri === 0;
      up.onclick = () => {
        const a = cfg.rows;
        [a[ri - 1], a[ri]] = [a[ri], a[ri - 1]];
        update();
      };
      const dn = el("button", "mini", "\u2193");
      dn.title = "move down";
      dn.disabled = ri === cfg.rows.length - 1;
      dn.onclick = () => {
        const a = cfg.rows;
        [a[ri + 1], a[ri]] = [a[ri], a[ri + 1]];
        update();
      };
      const rm = el("button", "mini danger", "\u2715");
      rm.title = "remove row";
      rm.onclick = () => {
        cfg.rows.splice(ri, 1);
        update();
      };
      acts.append(up, dn, rm);
      r.appendChild(acts);
      card.appendChild(r);
    });
    const maxRows = g.zonesInCol > 1 ? 3 : 5;
    const addWrap = el("div", "addwrap");
    const add = el("button", "add", "+ Add gesture");
    add.disabled = cfg.rows.length >= maxRows;
    add.onclick = () => {
      const used = cfg.rows.map((r) => r.marker);
      const next = ["tap1", "tap2", "hold", "tap3", "none"].find((m) => !used.includes(m)) || "none";
      cfg.rows.push({ icon: null, marker: next, filament: 2 });
      update();
    };
    const ph = el("button", "add", "+ Placeholder");
    ph.title = "Empty row - keeps the slot so both buttons line up";
    ph.disabled = cfg.rows.length >= maxRows;
    ph.onclick = () => {
      cfg.rows.push({ icon: null, marker: "none", filament: 2 });
      update();
    };
    addWrap.append(add, ph);
    card.appendChild(addWrap);
    host.appendChild(card);
  });
  host.classList.toggle("four", gs.length > 2);
}
var noSpot = /* @__PURE__ */ new Set();
var labelEls = [];
var placeTimers = /* @__PURE__ */ new Map();
function schedulePlace(i2) {
  clearTimeout(placeTimers.get(i2));
  placeTimers.set(i2, setTimeout(() => {
    const L = state.labels[i2];
    if (!L || L.manual) return;
    if (autoPlace(i2)) noSpot.delete(i2);
    else noSpot.add(i2);
    update();
  }, 220));
}
function buildLabelUI() {
  const host = $("#codelist");
  const many = labelCount() > 1;
  host.textContent = "";
  labelEls = state.labels.slice(0, labelCount()).map((L, i2) => {
    const block = el("div", "codeblock");
    if (many) block.appendChild(el("span", "codename", i2 === 0 ? "Upper half" : "Lower half"));
    const row = el("div", "coderow");
    const inp = el("input");
    inp.placeholder = "1234-567-8901 (a space starts a new line)";
    inp.spellcheck = false;
    inp.autocomplete = "off";
    inp.oninput = () => {
      L.text = inp.value;
      update();
      if (!L.manual && inp.value.trim()) schedulePlace(i2);
    };
    const find = el("button", "ghost", "Find spot");
    find.title = "Move this code to the largest flat area";
    find.onclick = () => {
      L.manual = false;
      if (autoPlace(i2)) noSpot.delete(i2);
      else noSpot.add(i2);
      update();
    };
    row.append(inp, find);
    block.appendChild(row);
    const sl = el("div", "codegrid");
    const sliders = {};
    [["x", "Position \u2190\u2192"], ["y", "Position \u2191\u2193"]].forEach(([k, lbl]) => {
      const d = el("div", "sl");
      const out = el("span");
      const r = el("input");
      r.type = "range";
      r.step = "0.5";
      r.oninput = () => {
        L[k] = +r.value;
        L.manual = true;
        out.textContent = (+r.value).toFixed(1) + " mm";
        noSpot.delete(i2);
        update();
      };
      d.append(el("b", null, lbl), out, r);
      sl.appendChild(d);
      sliders[k] = { r, out };
    });
    block.appendChild(sl);
    const info = el("p", "hint");
    block.appendChild(info);
    host.appendChild(block);
    return { inp, sliders, info };
  });
  const empty = el("p", "hint empty", "Leave empty to print no code.");
  host.appendChild(empty);
  labelEls.empty = empty;
}
function renderLabel() {
  const S = state.labelStyle;
  const host = $("#codelist");
  const base = project && project.bases && project.bases[0];
  const key = labelCount() + "|" + (base ? base.objId : "-");
  if (host.dataset.key !== key) {
    buildLabelUI();
    host.dataset.key = key;
  }
  state.labels.slice(0, labelCount()).forEach((L, i2) => {
    const e = labelEls[i2];
    if (!e) return;
    if (document.activeElement !== e.inp) e.inp.value = L.text || "";
    for (const k of ["x", "y"]) {
      const { r, out } = e.sliders[k];
      const lo = base ? (k === "x" ? base.x0 : base.y0) + 4 : -36;
      const hi = base ? (k === "x" ? base.x1 : base.y1) - 4 : 36;
      r.min = lo.toFixed(0);
      r.max = hi.toFixed(0);
      if (document.activeElement !== r) r.value = L[k];
      out.textContent = (+L[k]).toFixed(1) + " mm";
    }
    const lab = base ? labelOn(base, i2) : null;
    e.info.textContent = !lab ? "" : noSpot.has(i2) ? `No flat area fits ${lab.w.toFixed(1)} \xD7 ${lab.h.toFixed(1)} mm \u2014 lower the text height, or put it on one line.` : `${lab.w.toFixed(1)} \xD7 ${lab.h.toFixed(1)} mm` + (lab.z !== null ? ` on the surface at z = ${lab.z.toFixed(1)} mm` : "");
  });
  if (labelEls.empty)
    labelEls.empty.style.display = state.labels.slice(0, labelCount()).some((L) => (L.text || "").trim()) ? "none" : "";
  const chip = $("#codeFil");
  chip.style.background = state.filaments[(S.filament || 2) - 1] || "#888";
  chip.textContent = S.filament || 2;
  chip.classList.toggle("light", lumOf(state.filaments[(S.filament || 2) - 1] || "#888") > 0.6);
  chip.title = "Filament " + (S.filament || 2) + " - click to change";
  chip.onclick = () => {
    S.filament = (S.filament || 2) % state.filaments.length + 1;
    update();
  };
  document.querySelectorAll("[data-side]").forEach((b22) => {
    b22.classList.toggle("on", b22.dataset.side === (S.side || "front"));
    b22.onclick = () => {
      S.side = b22.dataset.side;
      noSpot.clear();
      state.labels.slice(0, labelCount()).forEach((L, i2) => {
        if (!L.manual) autoPlace(i2);
      });
      update();
    };
  });
  const cap = $("#capSlider");
  if (document.activeElement !== cap) cap.value = S.cap;
  $("#capOut").textContent = (+S.cap).toFixed(1) + " mm";
  cap.oninput = () => {
    S.cap = +cap.value;
    $("#capOut").textContent = (+cap.value).toFixed(1) + " mm";
    update();
    state.labels.slice(0, labelCount()).forEach((L, i2) => {
      if (!L.manual && (L.text || "").trim()) schedulePlace(i2);
    });
  };
}
function renderFilaments() {
  const host = $("#filaments");
  host.textContent = "";
  state.filaments.forEach((c, i2) => {
    const row = el("div", "fil");
    const sw = el("button", "swatch");
    sw.style.background = c;
    sw.title = "Pick colour";
    sw.onclick = () => openColor(i2);
    const name = el("span", "filname");
    name.append(el("b", null, String(i2 + 1)), document.createTextNode(i2 === 0 ? " \xB7 button body" : " \xB7 " + paletteName(c)));
    row.append(sw, name);
    if (i2 >= 2) {
      const rm = el("button", "mini danger", "\u2715");
      rm.title = "remove filament";
      rm.onclick = () => {
        state.filaments.splice(i2, 1);
        const max2 = state.filaments.length;
        state.zones.forEach((z) => z.rows.forEach((r) => {
          if ((r.filament || 2) > max2) r.filament = max2;
        }));
        if (state.markerFilament > max2) state.markerFilament = 0;
        update();
      };
      row.appendChild(rm);
    }
    host.appendChild(row);
  });
  const add = el("button", "add", "+ Filament");
  add.disabled = state.filaments.length >= 8;
  add.onclick = () => {
    state.filaments.push("#C12E1F");
    update();
  };
  host.appendChild(add);
  const sel = $("#markerFil");
  sel.textContent = "";
  const o0 = el("option", null, "same as the icon");
  o0.value = "0";
  sel.appendChild(o0);
  state.filaments.forEach((c, i2) => {
    const o = el("option", null, "always filament " + (i2 + 1));
    o.value = String(i2 + 1);
    sel.appendChild(o);
  });
  sel.value = String(state.markerFilament || 0);
  sel.onchange = () => {
    state.markerFilament = +sel.value;
    update();
  };
}
var norm = (c) => {
  let h = String(c).trim().replace(/^#/, "");
  if (h.length === 3) h = h.split("").map((x2) => x2 + x2).join("");
  return /^[0-9a-f]{6}$/i.test(h) ? "#" + h.toUpperCase() : null;
};
function paletteName(c) {
  const n = norm(c);
  const hit = PALETTE.find(([, hex2]) => hex2 === n);
  return hit ? hit[0] : n || "\u2014";
}
var colorTarget = -1;
function openColor(i2) {
  colorTarget = i2;
  const box = $("#cpgrid");
  box.textContent = "";
  const grid = el("div", "cgrid");
  PALETTE.forEach(([name, hex2]) => {
    const b = el("button", "cswatch");
    b.style.background = hex2;
    b.title = name + "  " + hex2;
    if (norm(state.filaments[i2]) === hex2) b.classList.add("sel");
    b.onclick = () => {
      setColor(hex2);
      closeColor();
    };
    grid.appendChild(b);
  });
  box.appendChild(grid);
  const cur = norm(state.filaments[i2]) || "#CCCCCC";
  $("#hex").value = cur;
  const rgb = [1, 3, 5].map((k) => parseInt(cur.substr(k, 2), 16));
  ["r", "g", "b"].forEach((ch, k) => {
    $("#sl_" + ch).value = rgb[k];
  });
  $("#cpreview").style.background = cur;
  $("#cpname").textContent = PALETTE.some(([, h]) => h === cur) ? paletteName(cur) : "custom colour";
  $("#cpick").classList.add("open");
}
function closeColor() {
  $("#cpick").classList.remove("open");
  colorTarget = -1;
}
function setColor(hex2, fromHexField) {
  const n = norm(hex2);
  if (n === null || colorTarget < 0) return;
  state.filaments[colorTarget] = n;
  $("#cpreview").style.background = n;
  $("#cpname").textContent = PALETTE.some(([, h]) => h === n) ? paletteName(n) : "custom colour";
  if (!fromHexField) $("#hex").value = n;
  const rgb = [1, 3, 5].map((k) => parseInt(n.substr(k, 2), 16));
  ["r", "g", "b"].forEach((ch, k) => {
    $("#sl_" + ch).value = rgb[k];
  });
  const keep = colorTarget;
  update();
  colorTarget = keep;
}
function fromSliders() {
  const v = ["r", "g", "b"].map((ch) => Math.max(0, Math.min(255, +$("#sl_" + ch).value)));
  setColor("#" + v.map((x2) => x2.toString(16).padStart(2, "0")).join(""));
}
var pickTarget = null;
function openPicker(side, rowIdx) {
  pickTarget = { side, rowIdx };
  $("#picker").classList.add("open");
  $("#search").value = "";
  $("#search").focus();
  renderPicker("");
}
function closePicker() {
  $("#picker").classList.remove("open");
}
function renderPicker(q) {
  const host = $("#pickgrid");
  host.textContent = "";
  q = q.trim().toLowerCase();
  const mk = (name) => {
    const b = el("button", "pick");
    b.innerHTML = iconSvgMarkup({ n: name }, 28);
    b.title = name.replace(/^mdi/, "");
    b.onclick = () => {
      choose({ n: name });
    };
    return b;
  };
  if (!q) {
    for (const [cat, names] of Object.entries(CATEGORIES)) {
      host.appendChild(el("h4", null, cat));
      const g2 = el("div", "grid");
      names.forEach((n) => g2.appendChild(mk(n)));
      host.appendChild(g2);
    }
    $("#pickhint").textContent = MDI ? "Searching all " + Object.keys(MDI).length + " MDI icons." : mdiFailed ? "The full MDI library could not be loaded - search covers the favourites above. Custom SVGs still work." : "Type to search - the full set of 7,400 MDI icons is fetched on first use.";
    return;
  }
  const pool = MDI || CURATED;
  const terms = q.split(/\s+/);
  const hits = Object.keys(pool).filter((n) => {
    const s = n.replace(/^mdi/, "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
    return terms.every((t) => s.includes(t));
  }).slice(0, 400);
  const g = el("div", "grid");
  hits.forEach((n) => g.appendChild(mk(n)));
  host.appendChild(g);
  const extra = MDI ? "" : mdiFailed ? " - favourites only, the full MDI library could not be loaded" : " - favourites only, loading the full library \u2026";
  $("#pickhint").textContent = (hits.length ? hits.length + " matches" : "No matches") + extra;
}
function choose(ref) {
  if (!pickTarget) return;
  state.zones[pickTarget.side].rows[pickTarget.rowIdx].icon = ref;
  closePicker();
  update();
}
async function readFile(file) {
  const buf = new Uint8Array(await file.arrayBuffer());
  let files;
  try {
    files = unzipSync(buf);
  } catch (e) {
    throw new Error("That is not a valid 3MF archive.");
  }
  if (!files["Metadata/model_settings.config"] || !files["3D/3dmodel.model"])
    throw new Error("That does not look like a Bambu Studio 3MF.");
  const buttons = analyze(files);
  if (buttons.length < 1) throw new Error('No button with an icon placeholder was found in this file. Please use the original "IKEA BILRESA - Dual Wall Switch Conversion" 3MF.');
  project = { name: file.name, files, buttons, bases: findBases(files) };
  fitZones(Math.max(1, Math.min(4, buttons[0].zones.length)));
  fitLabels(state.zonesPerButton);
  const pf = readFilaments(files);
  const untouched = JSON.stringify(state.filaments) === JSON.stringify(defaults().filaments);
  if (untouched) state.filaments = pf.slice();
  else while (state.filaments.length < pf.length) state.filaments.push(pf[state.filaments.length]);
  $("#fileinfo").innerHTML = "";
  $("#fileinfo").append(
    el("strong", null, file.name),
    el("span", null, ` \xB7 ${buttons.reduce((n, b) => n + b.zones.length, 0)} icon zones on ${buttons.length} piece${buttons.length > 1 ? "s" : ""} \xB7 ${buttons[0].width.toFixed(1)} \xD7 ${buttons[0].height.toFixed(1)} mm`)
  );
  $("#drop").classList.add("ok");
  $("#actions").classList.remove("disabled");
  update();
}
var downloadsP = null;
function getDownloads() {
  if (!downloadsP) downloadsP = (async () => {
    try {
      return window.claude && window.claude.use ? await window.claude.use("downloads") : null;
    } catch (e) {
      return null;
    }
  })();
  return downloadsP;
}
async function offerFile(name, data, mime) {
  const dl = await getDownloads();
  if (dl) {
    const safe = /\.(svg|zip|png|json|txt)$/i.test(name) ? name : name + ".zip";
    try {
      await dl.save({ filename: safe, data: new Blob([data], { type: mime }) });
      return safe !== name ? "renamed" : "ok";
    } catch (e) {
      if (e && e.code === "declined") return "declined";
      return "error";
    }
  }
  const url = URL.createObjectURL(new Blob([data], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4e3);
  return "ok";
}
function isClosed(tris) {
  const e = /* @__PURE__ */ new Map();
  for (let i2 = 0; i2 < tris.length; i2 += 3) {
    const t = [tris[i2], tris[i2 + 1], tris[i2 + 2]];
    for (let k = 0; k < 3; k++) {
      const a = t[k], b = t[(k + 1) % 3], key = a < b ? a + ":" + b : b + ":" + a;
      const o = e.get(key) || { f: 0, r: 0 };
      if (a < b) o.f++;
      else o.r++;
      e.set(key, o);
    }
  }
  for (const o of e.values()) if (o.f !== o.r || o.f !== 1) return false;
  return true;
}
function buildJobs() {
  const jobs = [];
  let allClosed = true;
  const gs = zoneList();
  gs.forEach((g, i2) => {
    if (!g.zone || !g.button) return;
    const { groups } = composeZone(g, i2);
    const map = wallToObject(g.button);
    const b = g.button;
    const parts = usedFilaments(groups).map((f) => {
      const m = extrude(polysFor(groups, f), b.topZ - state.style.depth, b.topZ + 0.02, map);
      if (m.tris.length && !isClosed(m.tris)) allClosed = false;
      return { filament: f, verts: m.verts, tris: m.tris };
    }).filter((p) => p.tris.length);
    jobs.push({ zone: g.zone, parts });
  });
  const labels = [];
  const S = state.labelStyle;
  for (const base of project.bases || []) {
    for (const lab of allLabels(base)) {
      if (lab.z === null) continue;
      const z = lab.z, d = S.depth;
      const m = S.side === "back" ? extrude(lab.polys, z - 0.02, z + d, (x2, y) => [x2, y]) : extrude(lab.polys, z - d, z + 0.02, (x2, y) => [x2, y]);
      if (!m.tris.length) continue;
      if (!isClosed(m.tris)) allClosed = false;
      labels.push({
        base,
        name: "Matter code" + (labelCount() > 1 ? " " + (lab.index + 1) : ""),
        parts: [{ filament: S.filament || 2, verts: m.verts, tris: m.tris }]
      });
    }
  }
  return { jobs, allClosed, labels };
}
async function doDownload() {
  const status = $("#status");
  if (!project) return;
  try {
    status.textContent = "building geometry \u2026";
    const { jobs, allClosed, labels } = buildJobs();
    if (!jobs.some((j) => j.parts.length) && !labels.length) {
      status.textContent = "No icons set.";
      return;
    }
    status.textContent = "writing 3MF \u2026";
    const zip = patch(project.files, jobs, state.filaments, labels);
    if (!allClosed) console.warn("One icon does not produce a fully closed mesh.");
    const base = project.name.replace(/\.3mf$/i, "") + " - custom icons.3mf";
    const r = await offerFile(base, zip, "model/3mf");
    status.textContent = r === "renamed" ? '\u2713 Saved. Important: strip the trailing ".zip" from the filename so Bambu Studio can open it.' : r === "declined" ? "Cancelled." : r === "error" ? "Download failed." : "\u2713 File saved.";
    if (!allClosed) status.textContent += " Note: one of the chosen icons does not produce a perfectly closed mesh - Bambu Studio repairs that on load.";
  } catch (e) {
    status.textContent = "Error: " + e.message;
  }
}
function sideSvg(col) {
  const gs = zoneList().map((g, i2) => ({ g, i: i2 })).filter((x2) => x2.g.col === col);
  if (!gs.length) return "";
  const w = gs[0].g.w, h = gs[0].g.h;
  const paths = gs.map(({ g, i: i2 }) => composeZone(g, i2).groups.map(
    (group) => group.rings.map((r) => {
      let s = "M";
      for (let k = 0; k < r.length; k += 2) s += (k ? "L" : "") + r[k].toFixed(3) + " " + (-r[k + 1]).toFixed(3);
      return s + "Z";
    }).join(" ")
  ).join(" ")).join(" ");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="${-w / 2} ${-h / 2} ${w} ${h}">
<path d="${paths}" fill="#000" fill-rule="evenodd"/>
</svg>`;
}
function renderAlign() {
  document.querySelectorAll("[data-align]").forEach((b) => {
    b.classList.toggle("on", b.dataset.align === state.align);
    b.onclick = () => {
      state.align = b.dataset.align;
      update();
    };
  });
}
function bindStyle() {
  document.querySelectorAll("[data-style]").forEach((inp) => {
    const key = inp.dataset.style;
    inp.value = state.style[key];
    const out = document.querySelector(`[data-out="${key}"]`);
    const show = () => {
      if (out) out.textContent = (+inp.value).toFixed(inp.step && +inp.step < 1 ? 1 : 0) + " mm";
    };
    show();
    inp.oninput = () => {
      state.style[key] = +inp.value;
      show();
      update();
    };
  });
}
function update() {
  renderAlign();
  renderLabel();
  document.querySelectorAll("[data-view]").forEach((b) => b.classList.toggle("on", b.dataset.view === state.view));
  renderFilaments();
  renderRows();
  drawPreview();
  save();
}
function init() {
  restore();
  bindStyle();
  const drop = $("#drop"), input = $("#file");
  drop.onclick = () => input.click();
  drop.ondragover = (e) => {
    e.preventDefault();
    drop.classList.add("hover");
  };
  drop.ondragleave = () => drop.classList.remove("hover");
  drop.ondrop = async (e) => {
    e.preventDefault();
    drop.classList.remove("hover");
    const f = e.dataTransfer.files[0];
    if (f) {
      try {
        await readFile(f);
      } catch (err2) {
        $("#fileinfo").textContent = err2.message;
        drop.classList.remove("ok");
      }
    }
  };
  input.onchange = async () => {
    const f = input.files[0];
    if (f) {
      try {
        await readFile(f);
      } catch (err2) {
        $("#fileinfo").textContent = err2.message;
        drop.classList.remove("ok");
      }
    }
  };
  $("#swap").onclick = () => {
    const n = state.zones.length / 2;
    state.zones = [...state.zones.slice(n), ...state.zones.slice(0, n)];
    update();
  };
  $("#invert").checked = state.swap;
  $("#invert").onchange = (e) => {
    state.swap = e.target.checked;
    update();
  };
  document.querySelectorAll("[data-view]").forEach((b) => {
    b.onclick = () => {
      state.view = b.dataset.view;
      update();
    };
  });
  $("#autofit").checked = state.autofit !== false;
  $("#autofit").onchange = (e) => {
    state.autofit = e.target.checked;
    update();
  };
  $("#reset").onclick = () => {
    const keep = project ? readFilaments(project.files) : null;
    state = defaults();
    if (keep) state.filaments = keep.slice();
    bindStyle();
    $("#invert").checked = false;
    $("#autofit").checked = true;
    update();
  };
  $("#download").onclick = doDownload;
  $("#svg0").onclick = () => offerFile("button left.svg", sideSvg(0), "image/svg+xml");
  $("#svg1").onclick = () => offerFile("button right.svg", sideSvg(1), "image/svg+xml");
  let searchTimer = null;
  $("#search").oninput = (e) => {
    const q = e.target.value;
    renderPicker(q);
    if (q.trim() && !MDI) {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(async () => {
        if (await loadMdi()) renderPicker($("#search").value);
      }, 250);
    }
  };
  $("#closeColor").onclick = closeColor;
  $("#cpick").onclick = (e) => {
    if (e.target.id === "cpick") closeColor();
  };
  ["r", "g", "b"].forEach((ch) => {
    $("#sl_" + ch).oninput = fromSliders;
  });
  $("#hex").oninput = () => {
    if (norm($("#hex").value)) setColor($("#hex").value, true);
  };
  $("#closePicker").onclick = closePicker;
  $("#picker").onclick = (e) => {
    if (e.target.id === "picker") closePicker();
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closePicker();
      closeColor();
    }
  });
  $("#clearicon").onclick = () => choose(null);
  $("#svgfile").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const txt = await f.text();
    const r = svgToRings(txt, 0.02);
    if (!r.rings.length) {
      $("#pickhint").textContent = "No shapes found in this SVG (only <path>, <rect>, <circle> and <polygon> are read).";
      return;
    }
    choose({ svg: txt, id: Math.random().toString(36).slice(2), name: f.name.replace(/\.svg$/i, "") });
  };
  window.addEventListener("resize", drawPreview);
  update();
  if (!MDI && missingIcons().length) loadMdi().then((ok) => {
    if (ok) update();
  });
  getDownloads().then((dl) => {
    if (dl) $("#ziphint").style.display = "block";
  });
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();

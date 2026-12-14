// @ts-nocheck — 데모 v3.0(demo/v3.0/index.html) GxPetArt 를 그대로 옮긴 그림 코드. 모양을 데모와 같게 유지하기 위해 손대지 말 것.
/* eslint-disable */
'use client';
import { createElement as el, useId, useEffect, useState } from 'react';
const G = (...a) => a.filter(Boolean).join(' ');
const STAGES = ['아기', '어린이', '청소년', '어른', '클리어 마스터'];
const gxStageMeta = (l) => ({ label: STAGES[Math.max(1, Math.min(5, l)) - 1] });
function RE() {
  const [r, setR] = useState(false);
  useEffect(() => { try { setR(window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch {} }, []);
  return r;
}
export const GX_PET_PALETTE = {
    DOG: { fur: "#E3A86E", shade: "#C2854F", belly: "#F8E4CC", ear: "#8F5B35", nose: "#3B2A21", inner: "#F2B4A0" },
    CAT: { fur: "#8E99B7", shade: "#6F7A9A", belly: "#E8EBF4", ear: "#6F7A9A", nose: "#E48C9E", inner: "#F3BFCB", stripe: "#5F6989" },
  },
  GX_STAGE_GEOM = [
    null,
    { headR: 46, bodyRx: 30, bodyRy: 24, eye: 0.15 },
    { headR: 43, bodyRx: 35, bodyRy: 29, eye: 0.135 },
    { headR: 40, bodyRx: 39, bodyRy: 34, eye: 0.125 },
    { headR: 38, bodyRx: 42, bodyRy: 38, eye: 0.115 },
    { headR: 38, bodyRx: 43, bodyRy: 39, eye: 0.115 },
  ],
  GX_INK = "#1F2433";
function GxStar({ x: e13, y: t, s: n, fill: r }) {
  return el("path", {
    d: `M${e13} ${t - n} L${e13 + n * 0.28} ${t - n * 0.28} L${e13 + n} ${t} L${e13 + n * 0.28} ${t + n * 0.28} L${e13} ${t + n} L${e13 - n * 0.28} ${t + n * 0.28} L${e13 - n} ${t} L${e13 - n * 0.28} ${t - n * 0.28} Z`,
    fill: r,
  });
}
export function GxPetArt({
  species: e13 = "DOG",
  level: t = 1,
  costume: n = "none",
  condition: r = "GOOD",
  size: a = 160,
  className: i,
  title: o,
  still: s,
  premiumFx: l,
}: { species?: string; level?: number; costume?: string; condition?: string; size?: number; className?: string; title?: string; still?: boolean; premiumFx?: boolean }) {
  const u = useId().replace(/[^a-zA-Z0-9]/g, ""),
    d = RE(),
    f = GX_PET_PALETTE[e13],
    p = Math.max(1, Math.min(5, t || 1));
  if (!f)
    return el(
      "span",
      {
        className: G("inline-flex items-center justify-center rounded-2xl bg-paper text-ink-mute", i),
        style: { width: a, height: a },
        role: "img",
        "aria-label": "메이트 이미지를 불러올 수 없어요",
      },
      "?",
    );
  const m = GX_STAGE_GEOM[p],
    g = 182,
    v = 100,
    b = g - m.bodyRy - 4,
    h = m.headR,
    y = 100,
    x = b - m.bodyRy - h * 0.5,
    C = r === "SLEEPY",
    E = r === "TIRED",
    w = r === "GREAT",
    j = n === "cap" ? "cap" : n === "crown" ? "crown" : p === 5 ? "mortar" : p === 1 ? "sprout" : null,
    A = x + h * 0.06,
    N = h * 0.38,
    O = h * m.eye,
    S = e13 === "DOG",
    P = o || `${S ? "강아지" : "고양이"} 메이트 · LV.${p} ${gxStageMeta(p).label}${C ? " · 졸림" : ""}`,
    B = (M) =>
      C
        ? el("path", {
            key: M,
            d: `M${M - O} ${A} q${O} ${O * 0.9} ${O * 2} 0`,
            stroke: GX_INK,
            strokeWidth: "2.6",
            fill: "none",
            strokeLinecap: "round",
          })
        : el(
            "g",
            { key: M },
            el("circle", { cx: M, cy: A, r: O, fill: GX_INK }),
            el("circle", { cx: M + O * 0.35, cy: A - O * 0.35, r: O * 0.32, fill: "#fff" }),
            E &&
              el("path", {
                d: `M${M - O - 1.5} ${A + 0.5} A${O + 1.5} ${O + 1.5} 0 0 1 ${M + O + 1.5} ${A + 0.5} Z`,
                fill: f.fur,
              }),
            E && el("path", { d: `M${M - O - 1} ${A + 0.5} L${M + O + 1} ${A + 0.5}`, stroke: GX_INK, strokeWidth: "1.6" }),
          ),
    D = el(
      "g",
      null,
      n === "aurora" && el("rect", { x: "0", y: "0", width: "200", height: "200", rx: "28", fill: `url(#au${u})` }),
      p === 5 && el("circle", { cx: y, cy: x + 18, r: h + 40, fill: `url(#gl${u})` }),
      l &&
        el("circle", {
          cx: y,
          cy: x + 18,
          r: h + 46,
          fill: "none",
          stroke: "#C8F23A",
          strokeWidth: "2",
          strokeDasharray: "3 7",
          opacity: ".9",
        }),
      el("ellipse", { cx: "100", cy: g + 5, rx: m.bodyRx + 12, ry: "6.5", fill: "#0E1530", opacity: ".12" }),
      S
        ? el("path", {
            d: `M${v + m.bodyRx * 0.8} ${b + 2} q24 -4 20 -30`,
            stroke: f.shade,
            strokeWidth: "10",
            fill: "none",
            strokeLinecap: "round",
          })
        : el(
            "g",
            null,
            el("path", {
              d: `M${v + m.bodyRx * 0.8} ${b + m.bodyRy * 0.4} c32 0 36 -42 14 -56`,
              stroke: f.fur,
              strokeWidth: "9",
              fill: "none",
              strokeLinecap: "round",
            }),
            el("path", {
              d: `M${v + m.bodyRx * 0.8 + 30} ${b + m.bodyRy * 0.4 - 22} l8 -2`,
              stroke: f.stripe,
              strokeWidth: "4",
              strokeLinecap: "round",
            }),
          ),
      p === 2 && el("rect", { x: v - m.bodyRx - 10, y: b - 18, width: "24", height: "32", rx: "8", fill: "#2443F5" }),
      el("ellipse", { cx: v, cy: b, rx: m.bodyRx, ry: m.bodyRy, fill: f.fur }),
      el("ellipse", { cx: v, cy: b + m.bodyRy * 0.18, rx: m.bodyRx * 0.6, ry: m.bodyRy * 0.66, fill: f.belly }),
      p === 2 &&
        el("path", {
          d: `M${v - m.bodyRx * 0.62} ${b - m.bodyRy * 0.78} L${v - m.bodyRx * 0.38} ${b + m.bodyRy * 0.5}`,
          stroke: "#2443F5",
          strokeWidth: "4.5",
          strokeLinecap: "round",
        }),
      el("ellipse", {
        cx: v - m.bodyRx * 0.45,
        cy: g - 4,
        rx: "11",
        ry: "7",
        fill: f.fur,
        stroke: f.shade,
        strokeWidth: "1.5",
      }),
      el("ellipse", {
        cx: v + m.bodyRx * 0.45,
        cy: g - 4,
        rx: "11",
        ry: "7",
        fill: f.fur,
        stroke: f.shade,
        strokeWidth: "1.5",
      }),
      p === 4 &&
        el(
          "g",
          null,
          el("path", {
            d: `M${v - 12} ${b - m.bodyRy + 6} L${v} ${b - 4} L${v + 12} ${b - m.bodyRy + 6}`,
            stroke: "#2443F5",
            strokeWidth: "2.5",
            fill: "none",
          }),
          el("rect", {
            x: v - 10,
            y: b - 5,
            width: "20",
            height: "15",
            rx: "3",
            fill: "#fff",
            stroke: "#2443F5",
            strokeWidth: "2",
          }),
          el("rect", { x: v - 6, y: b - 1, width: "12", height: "2.5", rx: "1", fill: "#2443F5" }),
        ),
      p === 5 &&
        el(
          "g",
          null,
          el("path", {
            d: `M${v - 9} ${b - m.bodyRy + 6} L${v - 4} ${b - 6} M${v + 9} ${b - m.bodyRy + 6} L${v + 4} ${b - 6}`,
            stroke: "#C8F23A",
            strokeWidth: "5",
            strokeLinecap: "round",
          }),
          el("circle", { cx: v, cy: b + 1, r: "10", fill: "#F5A524", stroke: "#C47800", strokeWidth: "1.5" }),
          el(GxStar, { x: v, y: b + 1, s: 6, fill: "#fff" }),
        ),
      n === "scarf" &&
        el(
          "g",
          null,
          el("rect", {
            x: v - m.bodyRx * 0.72,
            y: b - m.bodyRy - 3,
            width: m.bodyRx * 1.44,
            height: "11",
            rx: "5.5",
            fill: "#E24030",
          }),
          el("rect", {
            x: v + m.bodyRx * 0.22,
            y: b - m.bodyRy + 4,
            width: "10",
            height: "20",
            rx: "4",
            fill: "#C8352A",
            transform: `rotate(-12 ${v + m.bodyRx * 0.22} ${b - m.bodyRy + 4})`,
          }),
        ),
      !S &&
        el(
          "g",
          null,
          el("path", {
            d: `M${y - h * 0.86} ${x - h * 0.22} L${y - h * 0.78} ${x - h * 1.18} L${y - h * 0.2} ${x - h * 0.86} Z`,
            fill: f.fur,
          }),
          el("path", {
            d: `M${y + h * 0.86} ${x - h * 0.22} L${y + h * 0.78} ${x - h * 1.18} L${y + h * 0.2} ${x - h * 0.86} Z`,
            fill: f.fur,
          }),
          el("path", {
            d: `M${y - h * 0.7} ${x - h * 0.42} L${y - h * 0.68} ${x - h * 0.98} L${y - h * 0.34} ${x - h * 0.8} Z`,
            fill: f.inner,
          }),
          el("path", {
            d: `M${y + h * 0.7} ${x - h * 0.42} L${y + h * 0.68} ${x - h * 0.98} L${y + h * 0.34} ${x - h * 0.8} Z`,
            fill: f.inner,
          }),
        ),
      el("circle", { cx: y, cy: x, r: h, fill: f.fur }),
      S &&
        el(
          "g",
          null,
          el("ellipse", {
            cx: y - h * 0.86,
            cy: x - h * 0.05,
            rx: h * 0.3,
            ry: h * 0.6,
            fill: f.ear,
            transform: `rotate(18 ${y - h * 0.86} ${x - h * 0.05})`,
          }),
          el("ellipse", {
            cx: y + h * 0.86,
            cy: x - h * 0.05,
            rx: h * 0.3,
            ry: h * 0.6,
            fill: f.ear,
            transform: `rotate(-18 ${y + h * 0.86} ${x - h * 0.05})`,
          }),
          el("ellipse", { cx: y + h * 0.3, cy: x - h * 0.5, rx: h * 0.22, ry: h * 0.16, fill: f.belly, opacity: ".7" }),
        ),
      !S &&
        el(
          "g",
          { stroke: f.stripe, strokeWidth: "3.2", strokeLinecap: "round" },
          el("path", { d: `M${y} ${x - h * 0.95} L${y} ${x - h * 0.68}` }),
          el("path", { d: `M${y - h * 0.24} ${x - h * 0.9} L${y - h * 0.18} ${x - h * 0.66}` }),
          el("path", { d: `M${y + h * 0.24} ${x - h * 0.9} L${y + h * 0.18} ${x - h * 0.66}` }),
        ),
      el("ellipse", { cx: y, cy: x + h * 0.44, rx: h * (S ? 0.4 : 0.32), ry: h * (S ? 0.28 : 0.22), fill: f.belly }),
      S
        ? el("ellipse", { cx: y, cy: x + h * 0.3, rx: h * 0.13, ry: h * 0.09, fill: f.nose })
        : el("path", {
            d: `M${y - h * 0.08} ${x + h * 0.27} L${y + h * 0.08} ${x + h * 0.27} L${y} ${x + h * 0.36} Z`,
            fill: f.nose,
          }),
      el("path", {
        d: `M${y} ${x + h * 0.38} q${-h * 0.1} ${h * 0.14} ${-h * 0.2} ${h * 0.05} M${y} ${x + h * 0.38} q${h * 0.1} ${h * 0.14} ${h * 0.2} ${h * 0.05}`,
        stroke: S ? f.nose : GX_INK,
        strokeWidth: "2",
        fill: "none",
        strokeLinecap: "round",
      }),
      w && S && el("ellipse", { cx: y, cy: x + h * 0.53, rx: h * 0.08, ry: h * 0.07, fill: "#F27C8C" }),
      !S &&
        el(
          "g",
          { stroke: "#4A5373", strokeWidth: "1.4", opacity: ".55", strokeLinecap: "round" },
          el("path", { d: `M${y - h * 0.34} ${x + h * 0.4} l${-h * 0.42} ${-h * 0.06}` }),
          el("path", { d: `M${y - h * 0.34} ${x + h * 0.48} l${-h * 0.42} ${h * 0.06}` }),
          el("path", { d: `M${y + h * 0.34} ${x + h * 0.4} l${h * 0.42} ${-h * 0.06}` }),
          el("path", { d: `M${y + h * 0.34} ${x + h * 0.48} l${h * 0.42} ${h * 0.06}` }),
        ),
      B(y - N),
      B(y + N),
      el("circle", { cx: y - h * 0.62, cy: x + h * 0.34, r: h * 0.12, fill: f.inner, opacity: ".55" }),
      el("circle", { cx: y + h * 0.62, cy: x + h * 0.34, r: h * 0.12, fill: f.inner, opacity: ".55" }),
      p === 3 &&
        el(
          "g",
          null,
          el("path", {
            d: `M${y - h * 1.02} ${x - 2} A${h * 1.04} ${h * 1.04} 0 0 1 ${y + h * 1.02} ${x - 2}`,
            stroke: GX_INK,
            strokeWidth: "6",
            fill: "none",
            strokeLinecap: "round",
          }),
          el("rect", {
            x: y - h * 1.02 - 8,
            y: x - 12,
            width: "15",
            height: "25",
            rx: "6",
            fill: "#C8F23A",
            stroke: GX_INK,
            strokeWidth: "2.5",
          }),
          el("rect", {
            x: y + h * 1.02 - 7,
            y: x - 12,
            width: "15",
            height: "25",
            rx: "6",
            fill: "#C8F23A",
            stroke: GX_INK,
            strokeWidth: "2.5",
          }),
        ),
      p === 4 &&
        !C &&
        el(
          "g",
          { stroke: GX_INK, strokeWidth: "2.6", fill: "#fff", fillOpacity: ".18" },
          el("circle", { cx: y - N, cy: A, r: O * 2.2 }),
          el("circle", { cx: y + N, cy: A, r: O * 2.2 }),
          el("path", { d: `M${y - N + O * 2.2} ${A} L${y + N - O * 2.2} ${A}`, fill: "none" }),
        ),
      j === "sprout" &&
        el(
          "g",
          null,
          el("path", {
            d: `M${y} ${x - h} q-2 -10 2 -16`,
            stroke: "#5E8A2F",
            strokeWidth: "3",
            fill: "none",
            strokeLinecap: "round",
          }),
          el("ellipse", {
            cx: y - 7,
            cy: x - h - 14,
            rx: "8",
            ry: "4.5",
            fill: "#7DB24A",
            transform: `rotate(-28 ${y - 7} ${x - h - 14})`,
          }),
          el("ellipse", {
            cx: y + 9,
            cy: x - h - 17,
            rx: "8",
            ry: "4.5",
            fill: "#96C95C",
            transform: `rotate(24 ${y + 9} ${x - h - 17})`,
          }),
        ),
      j === "mortar" &&
        el(
          "g",
          null,
          el("rect", { x: y - h * 0.5, y: x - h * 0.98, width: h, height: h * 0.32, rx: "4", fill: "#0E1530" }),
          el("path", {
            d: `M${y - h * 0.98} ${x - h * 1.02} L${y} ${x - h * 1.34} L${y + h * 0.98} ${x - h * 1.02} L${y} ${x - h * 0.72} Z`,
            fill: "#18224A",
          }),
          el("path", {
            d: `M${y} ${x - h * 1.03} L${y + h * 0.78} ${x - h * 0.92} L${y + h * 0.8} ${x - h * 0.6}`,
            stroke: "#C8F23A",
            strokeWidth: "2.6",
            fill: "none",
          }),
          el("circle", { cx: y + h * 0.8, cy: x - h * 0.56, r: "3.6", fill: "#C8F23A" }),
        ),
      j === "cap" &&
        el(
          "g",
          null,
          el("path", {
            d: `M${y - h * 0.78} ${x - h * 0.5} A${h * 0.8} ${h * 0.72} 0 0 1 ${y + h * 0.78} ${x - h * 0.5} Z`,
            fill: "#2443F5",
          }),
          el("ellipse", { cx: y + h * 0.7, cy: x - h * 0.5, rx: h * 0.42, ry: h * 0.11, fill: "#1630C4" }),
          el("circle", { cx: y, cy: x - h * 1.2, r: "3.5", fill: "#C8F23A" }),
        ),
      j === "crown" &&
        el(
          "g",
          null,
          el("path", {
            d: `M${y - h * 0.55} ${x - h * 0.78} L${y - h * 0.6} ${x - h * 1.3} L${y - h * 0.25} ${x - h * 1.02} L${y} ${x - h * 1.4} L${y + h * 0.25} ${x - h * 1.02} L${y + h * 0.6} ${x - h * 1.3} L${y + h * 0.55} ${x - h * 0.78} Z`,
            fill: "#F5A524",
            stroke: "#C47800",
            strokeWidth: "1.6",
          }),
          el("circle", { cx: y, cy: x - h * 0.95, r: "3.5", fill: "#E24030" }),
          el("circle", { cx: y - h * 0.35, cy: x - h * 0.9, r: "2.6", fill: "#2443F5" }),
          el("circle", { cx: y + h * 0.35, cy: x - h * 0.9, r: "2.6", fill: "#2443F5" }),
        ),
      w &&
        el(
          "g",
          null,
          el(GxStar, { x: y - h * 1.25, y: x - h * 0.7, s: 7, fill: "#C8F23A" }),
          el(GxStar, { x: y + h * 1.3, y: x - h * 0.2, s: 5.5, fill: "#F5A524" }),
          el(GxStar, { x: y + h * 1.05, y: x - h * 1.05, s: 4, fill: "#C8F23A" }),
        ),
      C &&
        el(
          "g",
          { fill: "#8088A3", fontWeight: "800", fontFamily: "system-ui, sans-serif" },
          el("text", { x: y + h * 0.85, y: x - h * 0.75, fontSize: "15" }, "z"),
          el("text", { x: y + h * 1.12, y: x - h * 1.05, fontSize: "11" }, "z"),
        ),
    );
  return el(
    "svg",
    { viewBox: "0 0 200 200", width: a, height: a, role: "img", "aria-label": P, className: i },
    el(
      "defs",
      null,
      el(
        "linearGradient",
        { id: `au${u}`, x1: "0", y1: "0", x2: "1", y2: "1" },
        el("stop", { offset: "0", stopColor: "#2443F5", stopOpacity: ".28" }),
        el("stop", { offset: ".55", stopColor: "#2DD4BF", stopOpacity: ".22" }),
        el("stop", { offset: "1", stopColor: "#C8F23A", stopOpacity: ".32" }),
      ),
      el(
        "radialGradient",
        { id: `gl${u}` },
        el("stop", { offset: "0", stopColor: "#C8F23A", stopOpacity: ".55" }),
        el("stop", { offset: "1", stopColor: "#C8F23A", stopOpacity: "0" }),
      ),
    ),
    s || d
      ? D
      : el(
          "g",
          { className: C ? "plit-pet-bob is-slow" : "plit-pet-bob" },
          D,
        ),
  );
}

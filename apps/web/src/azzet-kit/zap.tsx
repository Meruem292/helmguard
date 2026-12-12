"use client";
// Power (zap) — MascotUI animated SVG + spatial audio (soft-clay · cozy)
import { createMascotIcon } from "./runtime";

export const ZapIcon = createMascotIcon({
  id: "zap",
  label: "Power",
  motionType: "zap-arc",
  svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 64 64\" fill=\"none\">\n  <defs>\n    <linearGradient id=\"g3d-pri-zap-soft-clay\" x1=\"12%\" y1=\"4%\" x2=\"88%\" y2=\"96%\">\n      <stop offset=\"0%\" stop-color=\"#fdba8a\" />\n      <stop offset=\"48%\" stop-color=\"#fc832d\" />\n      <stop offset=\"100%\" stop-color=\"#dd620a\" />\n    </linearGradient>\n    <linearGradient id=\"g3d-sec-zap-soft-clay\" x1=\"12%\" y1=\"4%\" x2=\"88%\" y2=\"96%\">\n      <stop offset=\"0%\" stop-color=\"#d5af9a\" />\n      <stop offset=\"48%\" stop-color=\"#b4704a\" />\n      <stop offset=\"100%\" stop-color=\"#944e28\" />\n    </linearGradient>\n    <linearGradient id=\"g3d-acc-zap-soft-clay\" x1=\"12%\" y1=\"4%\" x2=\"88%\" y2=\"96%\">\n      <stop offset=\"0%\" stop-color=\"#a8ecff\" />\n      <stop offset=\"48%\" stop-color=\"#62ddff\" />\n      <stop offset=\"100%\" stop-color=\"#40bee0\" />\n    </linearGradient>\n    <linearGradient id=\"g3d-soft-zap-soft-clay\" x1=\"12%\" y1=\"4%\" x2=\"88%\" y2=\"96%\">\n      <stop offset=\"0%\" stop-color=\"#FFFFFF\" />\n      <stop offset=\"48%\" stop-color=\"#fee5d3\" />\n      <stop offset=\"100%\" stop-color=\"#e3cabc\" />\n    </linearGradient>\n    <linearGradient id=\"g3d-white-zap-soft-clay\" x1=\"12%\" y1=\"4%\" x2=\"88%\" y2=\"96%\">\n      <stop offset=\"0%\" stop-color=\"#FFFFFF\" />\n      <stop offset=\"48%\" stop-color=\"#F8FAFC\" />\n      <stop offset=\"100%\" stop-color=\"#E5EAF2\" />\n    </linearGradient>\n    <filter id=\"el3d-zap-soft-clay\" x=\"-18%\" y=\"-16%\" width=\"136%\" height=\"142%\">\n      <feDropShadow dx=\"0\" dy=\"2.4\" stdDeviation=\"2.1\" flood-color=\"#c45709\" flood-opacity=\"0.26\" />\n    </filter>\n  </defs>\n  <g data-part=\"root\" filter=\"url(#el3d-zap-soft-clay)\">\n    \n          <g data-part=\"bolt\">\n            <polygon points=\"36,9 15,35 30,35 26,55 49,28 34,28\" fill=\"url(#g3d-sec-zap-soft-clay)\" stroke=\"#9c4507\" stroke-width=\"0.9\" stroke-linejoin=\"round\" />\n            <circle cx=\"33\" cy=\"31\" r=\"2.6\" fill=\"#FFFFFF\" opacity=\"0.85\" />\n          </g>\n  </g>\n</svg>",
});

export default ZapIcon;

"use client";

import dynamic from "next/dynamic";

/**
 * Every moving hero backdrop, each behind its own lazy import.
 *
 * Declared here, in a client module, rather than in the (server) home page:
 * there, even a dynamic import registers the component with the page and
 * its chunk ships whether or not it renders. From a client module each one
 * is a true async chunk, fetched only when its HERO_MODE renders it. So the
 * "static" mode loads no three.js, @react-three/*, postprocessing or Lenis.
 */
export const FilmBackdrop = dynamic(() => import("@/components/film/FilmBackdrop").then((m) => m.FilmBackdrop));
export const SiteBackdrop = dynamic(() => import("@/components/site-backdrop").then((m) => m.SiteBackdrop));
export const HeroVideo = dynamic(() => import("@/components/site/hero-video").then((m) => m.HeroVideo));
export const MorphBackdrop = dynamic(() => import("@/components/site/morph/MorphBackdrop").then((m) => m.MorphBackdrop));
export const HeroForms = dynamic(() => import("@/components/site/morph/HeroForms").then((m) => m.HeroForms));
export const DevHud = dynamic(() => import("@/components/site/morph/DevHud").then((m) => m.DevHud));

/*
 * Pengaturan bersama layar pembuka beranda (components/landing/hero-intro.tsx). Sengaja di modul biasa, bukan di
 * berkas "use client", supaya bisa dipakai komponen server (hero.tsx) sebagai nilai sungguhan.
 */

/** Saat tirai pembuka mulai terangkat (ms sejak halaman tampil). Semua jeda hero lain dihitung dari sini. */
export const INTRO_CURTAIN = 2150;
/** Atribut <html> yang membuat beranda melewati layar putih (lihat globals.css). */
export const INTRO_SEEN_ATTR = "data-intro-seen";
/** Catatan di sessionStorage bahwa layar pembuka sudah diputar; hilang sendiri saat tab ditutup. */
export const INTRO_STORAGE_KEY = "sandira-pembuka";
/**
 * Skrip kecil di <head> (app/layout.tsx). Berjalan sebelum halaman digambar, jadi saat beranda dimuat ulang layar
 * pembuka tidak sempat terlihat sekejap.
 */
export const INTRO_HEAD_SCRIPT = `try{if(sessionStorage.getItem("${INTRO_STORAGE_KEY}"))document.documentElement.setAttribute("${INTRO_SEEN_ATTR}","")}catch(e){}`;

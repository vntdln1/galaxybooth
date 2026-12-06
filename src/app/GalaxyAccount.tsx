"use client";

import { FormEvent, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Props = {
  open: boolean;
  onClose: () => void;
  onAuthChange: (email: string | null) => void;
  onRedeem: () => void;
};

export default function GalaxyAccount({ open, onClose, onAuthChange, onRedeem }: Props) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [website, setWebsite] = useState("");
  const [redeemCode, setRedeemCode] = useState("");
  const [message, setMessage] = useState("");
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !supabase) return;
    void supabase.auth.getUser().then(({ data }) => {
      const user = data.user;
      const isAnonymous = user?.app_metadata?.provider === "anonymous";
      const nextEmail = user && !isAnonymous ? user.email ?? null : null;
      setAccountEmail(nextEmail);
      onAuthChange(nextEmail);
    });
  }, [open, onAuthChange]);

  if (!open) return null;

  const submitAccount = async (event: FormEvent) => {
    event.preventDefault();
    if (website) {
      setMessage("Sip, cek inbox kamu ya.");
      return;
    }
    if (!supabase) return;
    setLoading(true);
    setMessage("");
    try {
      const { data: current } = await supabase.auth.getUser();
      const isAnonymous = current.user?.app_metadata?.provider === "anonymous";
      if (mode === "signup" && isAnonymous) {
        const { error } = await supabase.auth.updateUser({ email, password });
        if (error) throw error;
        setMessage("Akun kamu jadi. Cek email kalau diminta verifikasi.");
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setMessage("Akun dibuat. Cek email buat verifikasi, lalu masuk lagi.");
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const nextEmail = data.user.email ?? null;
        setAccountEmail(nextEmail);
        onAuthChange(nextEmail);
        setMessage("Masuk berhasil. Gas pakai kode redeem.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Ada yang nyangkut. Coba lagi ya.");
    } finally {
      setLoading(false);
    }
  };

  const redeem = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    setLoading(true);
    setMessage("");
    try {
      const { data, error } = await supabase.rpc("galaxy_redeem_code", { redeem_input: redeemCode });
      if (error) throw error;
      const benefit = Array.isArray(data) ? data[0] : data;
      if (benefit?.benefit === "day_pass") setMessage("Mantap. Free pass kamu aktif; hitungan mundurnya tampil di tombol unduh.");
      else setMessage(`Yeay. Dapat ${benefit?.remaining_free_exports ?? 0} export gratis.`);
      setRedeemCode("");
      onRedeem();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Kode belum bisa dipakai.");
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setAccountEmail(null);
      onAuthChange(null);
      setMode("login");
      setMessage("Udah keluar. Sampai ketemu lagi di orbit.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Logout belum berhasil.");
    } finally {
      setLoading(false);
    }
  };

  return <div className="account-modal" role="dialog" aria-modal="true" aria-labelledby="account-title"><section className="account-card"><button className="paywall-close" onClick={onClose} aria-label="Tutup akun">×</button>{accountEmail ? <><p className="module-label">GALAXY PASS</p><h2 id="account-title">Halo, <em>{accountEmail.split("@")[0]}</em>.</h2><p>Masukkan kode buat klaim export gratis atau free pass harian.</p><form onSubmit={redeem} className="redeem-form"><input value={redeemCode} onChange={(event) => setRedeemCode(event.target.value.toUpperCase().slice(0, 32))} placeholder="KODE REDEEM" required /><button disabled={loading}>{loading ? "Ngebut…" : "Redeem"}</button></form><button className="logout-button" onClick={() => void logout()} disabled={loading}>Keluar akun</button></> : <><p className="module-label">AKUN GALAXY</p><h2 id="account-title">Biar redeem<br /><em>nggak nyasar.</em></h2><p>Pakai email dan password aja. Nggak perlu Google, nggak ribet.</p><div className="account-tabs"><button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>Masuk</button><button className={mode === "signup" ? "active" : ""} onClick={() => setMode("signup")}>Bikin akun</button></div><form onSubmit={submitAccount} className="account-form"><label className="honeypot" aria-hidden="true">Website<input value={website} onChange={(event) => setWebsite(event.target.value)} tabIndex={-1} autoComplete="off" /></label><label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="kamu@email.com" required /></label><label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Minimal 6 karakter" minLength={6} required /></label><button disabled={loading}>{loading ? "Sebentar…" : mode === "login" ? "Masuk ke Galaxy" : "Bikin akun dulu"}</button></form></>}{message && <p className="account-message">{message}</p>}</section></div>;
}

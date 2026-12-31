"use client";

import { useState } from "react";
import { supabase } from "../../lib/supabase";

export default function AuthPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLogin, setIsLogin] = useState(true);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");

    if (!isLogin && password.length < 6) {
      setMessage("Şifre en az 6 karakter olmalı.");
      return;
    }

    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        window.location.href = "/";
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { username: email.split("@")[0] },
          },
        });
        if (error) throw error;
        setMessage("Kayıt başarılı! E-postanı kontrol et.");
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Bir hata oluştu."
      );
    } finally {
      setLoading(false);
    }
  }

  async function signInWith(provider: "google" | "github") {
    setLoading(true);
    setMessage("");

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      setMessage(error.message);
      setLoading(false);
    }
  }

  return (
    <main style={{
      minHeight: "100vh",
      background: "#0a0a0a",
      color: "white",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
      fontFamily: "Arial, sans-serif"
    }}>
      <div style={{
        width: "100%",
        maxWidth: 400,
        background: "#161616",
        border: "1px solid #303030",
        borderRadius: 16,
        padding: 30
      }}>
        <h1 style={{ textAlign: "center", fontSize: 28 }}>
          CreatorHub
        </h1>

        <p style={{ textAlign: "center", color: "#aaa" }}>
          {isLogin ? "Hesabına giriş yap" : "Yeni hesap oluştur"}
        </p>

        <button
          type="button"
          disabled={loading}
          onClick={() => signInWith("google")}
          style={socialButton}
        >
          Google ile devam et
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={() => signInWith("github")}
          style={socialButton}
        >
          GitHub ile devam et
        </button>

        <div style={{
          textAlign: "center",
          color: "#777",
          margin: "20px 0"
        }}>
          veya e-posta ile
        </div>

        <form onSubmit={handleSubmit} style={{
          display: "flex",
          flexDirection: "column",
          gap: 12
        }}>
          <input
            type="email"
            placeholder="E-posta adresin"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={inputStyle}
          />

          <input
            type="password"
            placeholder="Şifren (en az 6 karakter)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={inputStyle}
          />

          <button type="submit" disabled={loading} style={{
            ...socialButton,
            background: "#2563eb",
            border: "none",
            fontWeight: "bold"
          }}>
            {loading ? "İşleniyor..." : isLogin ? "Giriş Yap" : "Kayıt Ol"}
          </button>
        </form>

        {message && (
          <p style={{ color: "#f87171", textAlign: "center", fontSize: 13 }}>
            {message}
          </p>
        )}

        <button
          type="button"
          onClick={() => {
            setIsLogin(!isLogin);
            setMessage("");
          }}
          style={{
            background: "none",
            border: "none",
            color: "#60a5fa",
            width: "100%",
            marginTop: 20,
            cursor: "pointer"
          }}
        >
          {isLogin
            ? "Hesabın yok mu? Kayıt ol"
            : "Zaten hesabın var mı? Giriş yap"}
        </button>
      </div>
    </main>
  );
}

const inputStyle = {
  padding: 13,
  borderRadius: 8,
  border: "1px solid #333",
  background: "#0f0f0f",
  color: "white",
  fontSize: 14
};

const socialButton = {
  width: "100%",
  padding: 13,
  borderRadius: 8,
  border: "1px solid #444",
  background: "#222",
  color: "white",
  cursor: "pointer",
  fontSize: 14,
  marginTop: 8
};
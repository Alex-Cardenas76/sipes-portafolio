"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { useIsClient } from "@/lib/useIsClient";
import { actionLogin } from "../actions/auth.actions";
import styles from "./login.module.css";

const loginSchema = z.object({
  email: z.string().trim().min(1, "El correo es obligatorio.").email("Ingresa un correo válido."),
  password: z.string().min(1, "La contraseña es obligatoria."),
});

interface LoginFormProps {
  destino: string | null;
  sesionExpirada: boolean;
}

export function LoginForm({ destino, sesionExpirada }: LoginFormProps) {
  const router = useRouter();
  const hidratado = useIsClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Revisa los datos ingresados.");
      return;
    }

    setPending(true);

    try {
      const formData = new FormData(event.currentTarget);
      const res = await actionLogin(formData);
      if (!res.ok) {
        setError(res.error ?? "Correo o contraseña incorrectos.");
        return;
      }

      router.replace(destino ?? "/pedidos");
      router.refresh();
    } catch {
      setError("No pudimos conectarnos con el servidor. Inténtalo de nuevo.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={styles.wrapper}>
      <form className={styles.card} method="post" onSubmit={handleSubmit}>
        <div className={styles.brand}>
          <Image
            src="/logo.png"
            alt="Sublitex"
            width={210}
            height={40}
            priority
            style={{ height: "40px", width: "auto" }}
          />
        </div>
        <p className={styles.subtitle} style={{ marginTop: "12px", marginBottom: "24px" }}>
          Sistema de pedidos
        </p>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="email">Correo electrónico</label>
          <input
            className={styles.input}
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="password">Contraseña</label>
          <input
            className={styles.input}
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>

        {sesionExpirada && !error && (
          <p className={styles.error} role="status">Tu sesión expiró. Vuelve a iniciar sesión.</p>
        )}

        {error && <p className={styles.error} role="alert">{error}</p>}

        <button className={styles.submit} type="submit" disabled={pending || !hidratado}>
          {pending ? "Ingresando…" : "Ingresar"}
        </button>
        <Link href="/recuperar-contrasena" className={styles.accountLink}>
          Olvidé mi contraseña
        </Link>
      </form>
    </div>
  );
}

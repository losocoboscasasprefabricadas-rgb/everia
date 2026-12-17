import { useEffect, useState } from "react";

const KEY = "everia-sale-token";
const VALID = "3v3r14";

export function useSaleToken() {
  const [token, setToken] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const saved = sessionStorage.getItem(KEY) ?? "";
    if (saved === VALID) setToken(saved);
  }, []);

  function submit(value: string) {
    const next = value.trim();
    if (next !== VALID) {
      sessionStorage.removeItem(KEY);
      setToken("");
      setMsg("Token inválido. Sin él no se cambia la disponibilidad.");
      return;
    }
    sessionStorage.setItem(KEY, next);
    setToken(next);
    setMsg("Token aceptado en esta sesión. Lo que marques queda para los demás navegadores.");
  }

  return { token, msg, submit, ready: token === VALID };
}

export function SaleTokenForm({
  msg,
  ready,
  onSubmit,
}: {
  msg: string;
  ready: boolean;
  onSubmit: (value: string) => void;
}) {
  const [value, setValue] = useState("");
  return (
    <form
      className="mt-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(value);
      }}
    >
      <label className="text-xs tracking-widest text-mute uppercase" htmlFor="token-disponibilidad">
        Token para cambiar disponibilidad
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id="token-disponibilidad"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          type="password"
          autoComplete="off"
          className="min-w-0 flex-1 border border-line bg-sheet px-3 py-2 text-sm"
          placeholder={ready ? "Sesión activa" : "Token"}
        />
        <button type="submit" className="rounded-full bg-ink px-4 py-2 text-sm text-sheet">
          Validar
        </button>
      </div>
      <p className="mt-2 text-sm text-mute">{ready ? "Puedes marcar lotes." : msg || "Sin token no hay cambio."}</p>
    </form>
  );
}

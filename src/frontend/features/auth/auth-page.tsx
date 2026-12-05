"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ClipboardEvent,
} from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { postAuth } from "@/frontend/services/auth";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react";
import { Input } from "@/frontend/components/ui/input";
import { pageRoutes } from "@/shared/routes/pages";

export type AuthScreen = "login" | "signup" | "verify" | "forgot" | "sent" | "reset";
const titles: Record<AuthScreen, [string, string]> = {
  login: ["Welcome back", "Sign in to your contractor workspace"],
  signup: ["Create your account", "Sign up to get started"],
  verify: ["Verify your email", "Enter the six-digit code sent to your email."],
  forgot: ["Reset password", "We’ll send you a link to reset it."],
  sent: ["Reset password", "Check your inbox for a reset link."],
  reset: ["New password", "Enter your new password below."],
};

function Field({
  label,
  name,
  value,
  onChange,
  type = "text",
  error,
  autoComplete,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  error?: string;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);
  const password = type === "password";
  const Icon = password
    ? LockKeyhole
    : name === "company"
      ? Building2
      : name === "name"
        ? UserRound
        : Mail;
  return (
    <label htmlFor={name} className="text-body block text-[var(--foreground)]">
      <span>{label}</span>
      <span className="relative mt-2 block">
        <Icon
          aria-hidden="true"
          size={16}
          className="pointer-events-none absolute top-4 left-3 text-[var(--muted)]"
        />
        <Input
          id={name}
          name={name}
          type={password && visible ? "text" : type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          placeholder={type === "email" ? "you@example.com" : undefined}
          aria-invalid={!!error}
          aria-describedby={error ? `${name}-error` : undefined}
          className="h-12 bg-[var(--surface)] pr-10 pl-10"
        />
        {password && (
          <button
            type="button"
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
            className="absolute top-0 right-0 grid h-12 w-10 place-items-center text-[var(--muted)]"
          >
            {visible ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </span>
      {error && (
        <small
          id={`${name}-error`}
          role="alert"
          className="text-body-small mt-1 block text-[var(--danger)]"
        >
          {error}
        </small>
      )}
    </label>
  );
}

function VerificationCodeInput({
  digits,
  onChange,
  error,
}: {
  digits: string[];
  onChange: (digits: string[]) => void;
  error?: string;
}) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  function insertDigits(startIndex: number, value: string) {
    const entered = value.replace(/\D/g, "").slice(0, 6 - startIndex);
    if (!entered) return;

    const next = [...digits];
    for (let index = 0; index < entered.length; index += 1) {
      next[startIndex + index] = entered[index];
    }
    onChange(next);
    inputRefs.current[Math.min(startIndex + entered.length, 5)]?.focus();
  }

  function handleChange(index: number, value: string) {
    const entered = value.replace(/\D/g, "");
    if (!entered) {
      if (value === "") {
        const next = [...digits];
        next[index] = "";
        onChange(next);
      }
      return;
    }
    insertDigits(index, entered);
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < 5) {
      event.preventDefault();
      inputRefs.current[index + 1]?.focus();
    } else if (event.key === "Backspace" && !digits[index] && index > 0) {
      event.preventDefault();
      const next = [...digits];
      next[index - 1] = "";
      onChange(next);
      inputRefs.current[index - 1]?.focus();
    }
  }

  function handlePaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    event.preventDefault();
    insertDigits(index, pasted);
  }

  return (
    <fieldset className="text-center">
      <legend className="sr-only">Six-digit verification code</legend>
      <div
        className={`mx-auto mt-5 grid h-10 w-[216px] grid-cols-6 overflow-hidden rounded-xl border bg-[var(--surface)] focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)] ${error ? "border-[var(--danger)]" : "border-[var(--border)]"}`}
      >
        {digits.map((digit, index) => (
          <span
            key={index}
            className={`flex min-w-0 ${index < 5 ? "border-r border-[var(--border)]" : ""}`}
          >
            <input
              ref={(element) => {
                inputRefs.current[index] = element;
              }}
              type="text"
              name={index === 0 ? "code" : undefined}
              inputMode="numeric"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              maxLength={index === 0 ? 6 : 1}
              value={digit}
              onFocus={(event) => event.currentTarget.select()}
              onChange={(event) => handleChange(index, event.currentTarget.value)}
              onKeyDown={(event) => handleKeyDown(index, event)}
              onPaste={(event) => handlePaste(index, event)}
              aria-label={`Verification digit ${index + 1} of 6`}
              aria-invalid={!!error}
              aria-describedby={error ? "code-error" : undefined}
              className="text-card-title h-full w-full min-w-0 border-0 bg-transparent px-0 text-center text-[var(--foreground)] outline-none focus-visible:ring-0 focus-visible:outline-none"
            />
          </span>
        ))}
      </div>
    </fieldset>
  );
}

export function AuthPage({ screen }: { screen: AuthScreen }) {
  const router = useRouter();
  const [values, setValues] = useState({
    name: "",
    company: "",
    email: "",
    password: "",
    confirm: "",
  });
  const [codeDigits, setCodeDigits] = useState<string[]>(() => Array(6).fill(""));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendWaitUntil, setResendWaitUntil] = useState(0);
  const [challengeToken, setChallengeToken] = useState("");
  const [mfaRequired, setMfaRequired] = useState(false);
  const [enrollmentRequired, setEnrollmentRequired] = useState(false);
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const [factorCode, setFactorCode] = useState("");
  const [timeNow, setTimeNow] = useState(() => Date.now());
  const resendWait = Math.max(0, Math.ceil((resendWaitUntil - timeNow) / 1000));
  useEffect(() => {
    if (resendWaitUntil <= Date.now()) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setTimeNow(now);
      if (now >= resendWaitUntil) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendWaitUntil]);
  useEffect(() => {
    if (screen === "verify" && sessionStorage.getItem("ecompee-verification-email-sent") === "1") {
      const timer = window.setTimeout(() => {
        sessionStorage.removeItem("ecompee-verification-email-sent");
        const now = Date.now();
        setTimeNow(now);
        setResendWaitUntil(now + 60_000);
        toast.success("Verification email sent. Please check your inbox.");
      }, 0);
      return () => window.clearTimeout(timer);
    }
    if (screen === "login" && sessionStorage.getItem("ecompee-email-verified") === "1") {
      sessionStorage.removeItem("ecompee-email-verified");
      toast.success("Email verified. You can now sign in.");
    }
  }, [screen]);
  const update = (key: keyof typeof values, value: string) =>
    setValues((current) => ({ ...current, [key]: value }));
  function showError(message: string) {
    toast.error(message);
  }
  async function resendCode() {
    setResending(true);
    try {
      const {
        ok,
        status,
        payload: data,
      } = await postAuth<{
        data?: { message?: string };
        error?: { message?: string; retryAfterSeconds?: number };
      }>("resend-verification");
      if (!ok) {
        if (status === 429 && typeof data?.error?.retryAfterSeconds === "number") {
          const now = Date.now();
          setTimeNow(now);
          setResendWaitUntil(now + data.error.retryAfterSeconds * 1000);
        }
        showError(data?.error?.message ?? "Could not send a new code. Please try again.");
        return;
      }
      setCodeDigits(Array(6).fill(""));
      const now = Date.now();
      setTimeNow(now);
      setResendWaitUntil(now + 60_000);
      toast.success("A new verification email has been sent.");
    } catch {
      showError("Could not connect to the service. Check your connection and try again.");
    } finally {
      setResending(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (
      ((screen === "login" && !challengeToken) || ["signup", "forgot"].includes(screen)) &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)
    )
      nextErrors.email = "Enter a valid email address.";
    if (
      ((screen === "login" && !challengeToken) || ["signup", "reset"].includes(screen)) &&
      values.password.length < 6
    )
      nextErrors.password = "Use at least 6 characters.";
    if (screen === "login" && challengeToken && mfaRequired && !factorCode.trim())
      nextErrors.factorCode = useRecoveryCode
        ? "Enter a recovery code."
        : "Enter your six-digit code.";
    if (screen === "signup" && values.name.trim().length < 2) nextErrors.name = "Enter your name.";
    if (screen === "signup" && values.company.trim().length < 2)
      nextErrors.company = "Enter your company name.";
    if (["signup", "reset"].includes(screen) && values.confirm !== values.password)
      nextErrors.confirm = "The passwords do not match.";
    if (screen === "verify" && !codeDigits.every((digit) => /^\d$/.test(digit)))
      nextErrors.code = "Enter the six-digit code.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      toast.error("Please correct the highlighted fields and try again.");
      return;
    }
    if (["signup", "verify", "forgot", "reset"].includes(screen)) {
      setBusy(true);
      try {
        const endpoint =
          screen === "signup"
            ? "register"
            : screen === "verify"
              ? "verify-registration"
              : screen === "forgot"
                ? "forgot-password"
                : "reset-password";
        const body =
          screen === "signup"
            ? {
                name: values.name,
                company: values.company,
                email: values.email,
                password: values.password,
              }
            : screen === "verify"
              ? { code: codeDigits.join("") }
              : screen === "forgot"
                ? { email: values.email }
                : {
                    token: new URLSearchParams(window.location.search).get("token"),
                    password: values.password,
                  };
        const { ok, payload: data } = await postAuth<{
          data?: { message?: string };
          error?: { message?: string };
        }>(endpoint, body);
        if (!ok) {
          showError(
            data?.error?.message ?? "The request could not be completed. Please try again.",
          );
          return;
        }
        setValues((current) => ({ ...current, password: "", confirm: "" }));
        setCodeDigits(Array(6).fill(""));
        if (screen === "signup") {
          sessionStorage.setItem("ecompee-verification-email-sent", "1");
          router.push("/verify");
          return;
        }
        if (screen === "verify") {
          try {
            const result = await signIn("credentials", { verification: "1", redirect: false });
            if (result?.ok && !result.error) {
              toast.success("Email verified. Welcome to ECOMPEE.");
              router.replace("/workspace");
              router.refresh();
              return;
            }
          } catch {
            // Account verification succeeded; sign-in remains available as a fallback.
          }
          sessionStorage.setItem("ecompee-email-verified", "1");
          router.replace("/login");
          return;
        }
        const message = data?.data?.message ?? "Your request was completed.";
        toast.success(message);
        if (screen === "reset") window.history.replaceState(null, "", "/reset-password");
      } catch {
        showError("Could not connect to the service. Check your connection and try again.");
      } finally {
        setBusy(false);
      }
      return;
    }
    if (screen !== "login") {
      showError("This action is not available on this page.");
      return;
    }
    setBusy(true);
    try {
      let nextChallengeToken = challengeToken;
      let nextMfaRequired = mfaRequired;
      let nextEnrollmentRequired = enrollmentRequired;
      if (!nextChallengeToken) {
        const preAuth = await postAuth<{
          data?: { challengeToken?: string; mfaRequired?: boolean; enrollmentRequired?: boolean };
          error?: { message?: string };
        }>("pre-auth", { email: values.email, password: values.password });
        if (preAuth.ok && preAuth.payload?.data?.challengeToken) {
          nextChallengeToken = preAuth.payload.data.challengeToken;
          nextMfaRequired = Boolean(preAuth.payload.data.mfaRequired);
          nextEnrollmentRequired = Boolean(preAuth.payload.data.enrollmentRequired);
          setChallengeToken(nextChallengeToken);
          setMfaRequired(nextMfaRequired);
          setEnrollmentRequired(nextEnrollmentRequired);
          setValues((current) => ({ ...current, password: "" }));
          if (nextMfaRequired) {
            setFactorCode("");
            setErrors({});
            return;
          }
        } else if (preAuth.status === 401) {
          const {
            ok,
            status,
            payload: data,
          } = await postAuth<{ error?: { message?: string } }>("resume-registration", {
            email: values.email,
            password: values.password,
          });
          if (ok) {
            sessionStorage.setItem("ecompee-verification-email-sent", "1");
            router.push("/verify");
            return;
          }
          if (status === 429 || status >= 500) {
            showError(
              data?.error?.message ?? "Sign-in is temporarily unavailable. Please try again later.",
            );
            return;
          }
          showError(
            "Unable to sign in. Check your email and password. If your registration is unverified, it may have expired or reached its attempt limit.",
          );
          return;
        } else {
          showError(
            preAuth.payload?.error?.message ??
              "Sign-in is temporarily unavailable. Please try again shortly.",
          );
          return;
        }
      }

      const result = await signIn("credentials", {
        preAuthToken: nextChallengeToken,
        ...(nextMfaRequired
          ? useRecoveryCode
            ? { recoveryCode: factorCode }
            : { totpCode: factorCode }
          : {}),
        redirect: false,
      });
      if (result?.ok && !result.error) {
        router.replace(nextEnrollmentRequired ? pageRoutes.mfaSetup : pageRoutes.workspace);
        router.refresh();
        return;
      }
      showError(
        result?.error === "CredentialsSignin"
          ? nextMfaRequired
            ? "That authenticator or recovery code could not be verified. Try again or use another recovery code."
            : "Unable to sign in. Check your email and password. If your registration is unverified, it may have expired or reached its attempt limit."
          : "Sign-in is temporarily unavailable. Please try again shortly.",
      );
    } catch {
      showError("Could not connect to the sign-in service. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  const [title, subtitle] =
    screen === "login" && challengeToken && mfaRequired
      ? ["Verify your sign-in", "Enter a code from your authenticator app or use a recovery code."]
      : titles[screen];
  const isLogin = screen === "login";
  return (
    <main className="flex min-h-[100svh] items-center justify-center bg-[var(--background)] px-5 py-12">
      <section className={`w-full ${isLogin ? "max-w-[384px]" : "max-w-[448px]"}`}>
        <Link href="/" aria-label="ECOMPEE home" className="mx-auto mb-10 block w-[168px]">
          <Image
            src="/branding/ecompee-logo.png"
            alt="ECOMPEE"
            width={1700}
            height={400}
            priority
          />
        </Link>
        {!isLogin && (
          <div className="mb-6 text-center">
            <h1 className="text-page-title font-[family-name:var(--font-display)] font-semibold tracking-[-0.04em]">
              {title}
            </h1>
            <p className="text-body-small mt-2 text-[var(--muted)]">{subtitle}</p>
          </div>
        )}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-7">
          {isLogin && (
            <div className="mb-7 text-center">
              <h1 className="text-page-title font-[family-name:var(--font-display)] font-semibold tracking-[-0.04em]">
                {title}
              </h1>
              <p className="text-body-small mt-2 text-[var(--muted)]">{subtitle}</p>
            </div>
          )}
          {screen === "sent" ? (
            <>
              <p className="text-body py-5 text-center text-[var(--muted)]">
                If an account exists, a reset link may have been sent. Please check your inbox.
              </p>
              <Link
                href="/login"
                className="text-body-small flex items-center justify-center gap-2 text-[var(--accent)]"
              >
                <ArrowLeft size={14} /> Back to log in
              </Link>
            </>
          ) : (
            <form noValidate onSubmit={submit} className="grid gap-4">
              {screen === "signup" && (
                <>
                  <Field
                    label="Your name"
                    name="name"
                    value={values.name}
                    onChange={(v) => update("name", v)}
                    autoComplete="name"
                    error={errors.name}
                  />
                  <Field
                    label="Company name"
                    name="company"
                    value={values.company}
                    onChange={(v) => update("company", v)}
                    autoComplete="organization"
                    error={errors.company}
                  />
                </>
              )}
              {((screen === "login" && !challengeToken) ||
                ["signup", "forgot"].includes(screen)) && (
                <Field
                  label={isLogin ? "Email" : "Email address"}
                  name="email"
                  type="email"
                  value={values.email}
                  onChange={(v) => update("email", v)}
                  autoComplete="email"
                  error={errors.email}
                />
              )}
              {((screen === "login" && !challengeToken) ||
                ["signup", "reset"].includes(screen)) && (
                <div>
                  <div className="relative">
                    {isLogin && (
                      <Link
                        href="/forgot-password"
                        className="text-body-small absolute top-0 right-0 text-[var(--accent)]"
                      >
                        Forgot password?
                      </Link>
                    )}
                    <Field
                      label={screen === "reset" ? "New password" : "Password"}
                      name="password"
                      type="password"
                      value={values.password}
                      onChange={(v) => update("password", v)}
                      autoComplete={isLogin ? "current-password" : "new-password"}
                      error={errors.password}
                    />
                  </div>
                </div>
              )}
              {screen === "login" && challengeToken && mfaRequired && (
                <div className="grid gap-3">
                  <Field
                    label={useRecoveryCode ? "Recovery code" : "Authenticator code"}
                    name="factorCode"
                    value={factorCode}
                    onChange={setFactorCode}
                    autoComplete={useRecoveryCode ? "off" : "one-time-code"}
                    error={errors.factorCode}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setUseRecoveryCode(!useRecoveryCode);
                      setFactorCode("");
                      setErrors({});
                    }}
                    className="text-body-small justify-self-start text-[var(--accent)]"
                  >
                    {useRecoveryCode ? "Use authenticator code" : "Use a recovery code"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChallengeToken("");
                      setMfaRequired(false);
                      setEnrollmentRequired(false);
                      setFactorCode("");
                      setUseRecoveryCode(false);
                    }}
                    className="text-body-small justify-self-start text-[var(--muted)]"
                  >
                    Back to password
                  </button>
                </div>
              )}
              {(screen === "signup" || screen === "reset") && (
                <Field
                  label="Confirm password"
                  name="confirm"
                  type="password"
                  value={values.confirm}
                  onChange={(v) => update("confirm", v)}
                  autoComplete="new-password"
                  error={errors.confirm}
                />
              )}
              {screen === "verify" && (
                <div>
                  <VerificationCodeInput
                    digits={codeDigits}
                    onChange={setCodeDigits}
                    error={errors.code}
                  />
                  {errors.code && (
                    <small
                      id="code-error"
                      role="alert"
                      className="text-body-small mt-1 block text-center text-[var(--danger)]"
                    >
                      {errors.code}
                    </small>
                  )}
                </div>
              )}
              <button
                type="submit"
                disabled={busy || resending}
                className="text-button flex h-12 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] text-[#061626] disabled:opacity-60"
              >
                {busy
                  ? screen === "signup"
                    ? "Creating account…"
                    : screen === "verify"
                      ? "Verifying…"
                      : isLogin
                        ? "Signing in…"
                        : screen === "forgot"
                          ? "Sending…"
                          : "Resetting password…"
                  : isLogin
                    ? challengeToken && mfaRequired
                      ? "Verify and sign in"
                      : "Sign in"
                    : screen === "signup"
                      ? "Create account"
                      : screen === "verify"
                        ? "Verify"
                        : screen === "forgot"
                          ? "Send reset link"
                          : "Reset password"}
                {isLogin && <ArrowRight size={15} />}
              </button>
              {screen === "verify" && (
                <p className="text-body-small text-center text-[var(--muted)]">
                  Didn’t receive the code?{" "}
                  <button
                    type="button"
                    disabled={resending || busy || resendWait > 0}
                    onClick={resendCode}
                    className="text-[var(--accent)] disabled:opacity-60"
                  >
                    {resending
                      ? "Sending…"
                      : resendWait > 0
                        ? `Resend in ${resendWait}s`
                        : "Resend code"}
                  </button>
                </p>
              )}
              <p className="text-body-small text-center leading-5 text-[var(--muted)]">
                {isLogin
                  ? challengeToken && mfaRequired
                    ? "Enter a code from your authenticator app or use a one-time recovery code."
                    : "Sign in with your email and password."
                  : screen === "signup" || screen === "verify"
                    ? "A verification code expires after 15 minutes."
                    : "For your security, reset links expire after 30 minutes."}
              </p>
              <div className="text-body-small text-center text-[var(--muted)]">
                {isLogin ? (
                  <>
                    Don’t have an account?{" "}
                    <Link className="text-[var(--accent)]" href="/signup">
                      Sign up
                    </Link>
                  </>
                ) : screen === "signup" ? (
                  <>
                    Already have an account?{" "}
                    <Link className="text-[var(--accent)]" href="/login">
                      Log in
                    </Link>
                  </>
                ) : (
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 text-[var(--accent)]"
                  >
                    <ArrowLeft size={14} /> Back to log in
                  </Link>
                )}
              </div>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}

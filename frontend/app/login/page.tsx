"use client";
import Image from "next/image";
import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { IconArrowRight } from "@tabler/icons-react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { emailOtp, signIn } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { drawerToast } from "@/components/ui/toast";
import { API_ORIGIN } from "@/lib/api-urls";
import { SHOP_EMAIL } from "@/lib/concerns";

const linkStyles =
  "rounded-sm text-primary underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

// How long before "Resend code" works again, in seconds
const RESEND_WAIT = 60;
const CODE_LENGTH = 6;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// The longest an email address can be, checked by the server too
const MAX_EMAIL_LENGTH = 254;

// Where a signed-in person goes next: the server sends them on by role, and
// a customer back to the page in ?next=, such as where they were chatting
// with Sugar
function afterSignIn() {
  const next = new URLSearchParams(window.location.search).get("next");
  return next
    ? `${API_ORIGIN}/post-login?next=${encodeURIComponent(next)}`
    : `${API_ORIGIN}/post-login`;
}

// When an admin has blocked the account
const blockedMessage = `This account is blocked. If you think this is a mistake, email ${SHOP_EMAIL}.`;

export default function LoginPage() {
  const [googlePending, setGooglePending] = useState(false);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  // Set once a code was sent; the page then asks for the code
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const codeInput = useRef<HTMLInputElement>(null);
  const [codeFocused, setCodeFocused] = useState(false);

  // A sign-in that fails on Google's side comes back as ?error=
  useEffect(() => {
    const url = new URL(window.location.href);
    const error = url.searchParams.get("error");
    if (!error) return;
    drawerToast.add(
      error === "ACCOUNT_BLOCKED"
        ? {
            title: blockedMessage,
            type: "error",
            // Stays until closed
            timeout: 0,
          }
        : { title: "Sign-in didn't finish. Please try again.", type: "error" },
    );
    url.searchParams.delete("error");
    window.history.replaceState(null, "", url);
  }, []);

  // Counts down the wait before another code can be sent
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn(resendIn - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const signInWithGoogle = async () => {
    setGooglePending(true);
    try {
      const { error } = await signIn.social({
        provider: "google",
        callbackURL: afterSignIn(),
        // Keeps ?next= for another try
        errorCallbackURL: window.location.href,
      });
      // On success the browser is already leaving for Google's page
      if (!error) return;
    } catch {
      // The shop's server couldn't be reached
    }
    setGooglePending(false);
    drawerToast.add({
      title: "Could not sign in with Google. Please try again.",
      type: "error",
    });
  };

  const sendCode = async (to: string) => {
    setSending(true);
    try {
      const { error } = await emailOtp.sendVerificationOtp({
        email: to,
        type: "sign-in",
      });
      if (error) throw error;
      setSentTo(to);
      setCode("");
      setCodeError(null);
      setResendIn(RESEND_WAIT);
      return true;
    } catch (error) {
      const { status, code } = (error ?? {}) as {
        status?: number;
        code?: string;
      };
      drawerToast.add(
        code === "ACCOUNT_BLOCKED"
          ? { title: blockedMessage, type: "error", timeout: 0 }
          : {
              title:
                code === "TOO_MANY_CODES"
                  ? "Too many codes asked for. Try again in an hour, or sign in with Google."
                  : status === 429
                    ? "Too many codes asked for. Please wait a minute and try again."
                    : "Could not send the code. Please try again.",
              type: "error",
            },
      );
      return false;
    } finally {
      setSending(false);
    }
  };

  const submitEmail = async (event: FormEvent) => {
    event.preventDefault();
    const to = email.trim().toLowerCase();
    if (!emailPattern.test(to) || to.length > MAX_EMAIL_LENGTH) {
      setEmailError("Enter a valid email address.");
      return;
    }
    setEmailError(null);
    await sendCode(to);
  };

  const resend = async () => {
    if (!sentTo || resendIn > 0) return;
    if (await sendCode(sentTo)) {
      drawerToast.add({ title: `New code sent to ${sentTo}`, type: "success" });
      codeInput.current?.focus();
    }
  };

  const verify = async (otp: string) => {
    if (!sentTo || otp.length !== CODE_LENGTH || verifying) return;
    setVerifying(true);
    setCodeError(null);
    try {
      const { error } = await signIn.emailOtp({ email: sentTo, otp });
      if (!error) {
        // The shop's server, not a Next.js page
        window.location.assign(afterSignIn());
        return;
      }
      setCodeError(
        error.code === "ACCOUNT_BLOCKED"
          ? blockedMessage
          : error.code === "TOO_MANY_ATTEMPTS"
            ? "Too many tries. Get a new code."
            : "That code is wrong or has expired.",
      );
    } catch {
      setCodeError("Could not check the code. Please try again.");
    }
    setVerifying(false);
  };

  const changeCode = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, CODE_LENGTH);
    setCode(digits);
    setCodeError(null);
    // A full code, typed, pasted or filled in from the email, signs in at once
    if (digits.length === CODE_LENGTH) void verify(digits);
  };

  const changeEmail = () => {
    setSentTo(null);
    setCode("");
    setCodeError(null);
  };

  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <section className="flex flex-col justify-center px-6 py-12 sm:px-16 ">
        <div className="mx-auto w-full max-w-xs space-y-8 ">
          <BrandLogo className="mx-auto h-16" />

          {sentTo === null ? (
            <>
              <p className="text-muted-foreground text-center">
                To get started, <br /> sign in below
              </p>

              <form onSubmit={submitEmail} noValidate>
                <Field data-invalid={emailError !== null} className="gap-2">
                  <FieldLabel htmlFor="email" className="sr-only">
                    Email
                  </FieldLabel>
                  <InputGroup className="h-11">
                    <InputGroupInput
                      id="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="Enter your email"
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        setEmailError(null);
                      }}
                      aria-invalid={emailError !== null}
                      aria-describedby={emailError ? "email-error" : undefined}
                      className="pl-3"
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        type="submit"
                        variant="default"
                        size="icon-sm"
                        aria-label="Send sign-in code"
                        disabled={sending}
                      >
                        <IconArrowRight />
                      </InputGroupButton>
                    </InputGroupAddon>
                  </InputGroup>
                  <FieldError id="email-error">{emailError}</FieldError>
                </Field>
              </form>

              <div className="text-muted-foreground flex items-center gap-3 text-xs before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
                or
              </div>

              <Button
                className="h-11 w-full"
                disabled={googlePending}
                onClick={signInWithGoogle}
              >
                <Image
                  src="/brand/google.svg"
                  alt=""
                  width={14}
                  height={14}
                  className="size-3.5 object-contain"
                />
                Sign in with Google
              </Button>

              <p className="text-muted-foreground text-center text-xs text-balance">
                By continuing, you agree to our{" "}
                <Link href="/terms" className={linkStyles}>
                  Terms of Service
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className={linkStyles}>
                  Privacy Policy
                </Link>
                .
              </p>
            </>
          ) : (
            <>
              <div className="space-y-2 text-center">
                <h1 className="text-primary text-xl font-semibold">
                  Check your email
                </h1>
                <p className="text-muted-foreground text-sm">
                  We sent a 6-digit code to
                  <br />
                  <span className="text-foreground font-medium">
                    {sentTo}
                  </span>{" "}
                  ·{" "}
                  <button
                    type="button"
                    onClick={changeEmail}
                    className={linkStyles}
                  >
                    Change
                  </button>
                </p>
              </div>

              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void verify(code);
                }}
              >
                {/* One real input over six boxes, so paste and the phone's
                    "from Messages/Mail" code suggestion both work */}
                <Field
                  data-invalid={codeError !== null}
                  className="items-center *:w-fit"
                >
                  <FieldLabel htmlFor="code" className="sr-only">
                    6-digit code
                  </FieldLabel>
                  <div className="relative">
                    <div aria-hidden className="flex gap-2">
                      {Array.from({ length: CODE_LENGTH }, (_, index) => {
                        const active =
                          index === Math.min(code.length, CODE_LENGTH - 1);
                        return (
                          <div
                            key={index}
                            className={cn(
                              "bg-input/50 flex h-13 w-11 items-center justify-center rounded-xl border border-transparent text-xl font-semibold",
                              codeError
                                ? "border-destructive ring-destructive/20 ring-3"
                                : active &&
                                    codeFocused &&
                                    "border-ring ring-ring/30 ring-3",
                            )}
                          >
                            {code[index] ?? ""}
                          </div>
                        );
                      })}
                    </div>
                    <input
                      id="code"
                      ref={codeInput}
                      autoFocus
                      value={code}
                      onChange={(event) => changeCode(event.target.value)}
                      onFocus={() => setCodeFocused(true)}
                      onBlur={() => setCodeFocused(false)}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]*"
                      maxLength={CODE_LENGTH}
                      aria-invalid={codeError !== null}
                      aria-describedby={codeError ? "code-error" : undefined}
                      disabled={verifying}
                      className="absolute inset-0 rounded-xl text-transparent caret-transparent opacity-0 outline-none"
                    />
                  </div>

                  <FieldError id="code-error" className="text-center">
                    {codeError}
                  </FieldError>
                </Field>

                <Button
                  type="submit"
                  className="h-11 w-full"
                  disabled={code.length !== CODE_LENGTH || verifying}
                >
                  {verifying ? "Signing in…" : "Verify and sign in"}
                </Button>

                {codeError ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 w-full"
                    disabled={resendIn > 0 || sending}
                    onClick={resend}
                  >
                    {resendIn > 0
                      ? `Resend code in ${resendIn}s`
                      : "Resend code"}
                  </Button>
                ) : (
                  <p className="text-muted-foreground text-center text-xs">
                    Didn&apos;t get it? Check spam, or{" "}
                    {resendIn > 0 ? (
                      <>
                        resend in{" "}
                        <span className="text-foreground font-medium tabular-nums">
                          {Math.floor(resendIn / 60)}:
                          {String(resendIn % 60).padStart(2, "0")}
                        </span>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={resend}
                        disabled={sending}
                        className={linkStyles}
                      >
                        resend the code
                      </button>
                    )}
                  </p>
                )}
              </form>

              <p className="text-muted-foreground text-center text-xs">
                The code expires in 5 minutes.
              </p>
            </>
          )}
        </div>
      </section>
      <section className="hidden flex-col items-center justify-center gap-2 bg-muted p-10 lg:flex">
        <Image
          src="/images/login-storefront.svg"
          alt=""
          width={440}
          height={440}
          className="w-full max-w-md"
        />
        <h2 className="text-primary text-center text-2xl font-semibold text-balance">
          Your neighborhood bakeshop in Bohol
        </h2>
        <p className="text-muted-foreground max-w-sm text-center text-balance">
          Baked fresh in Guindulman and brought to your door.
        </p>
      </section>
    </main>
  );
}

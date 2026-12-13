"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { signIn } from "@/lib/auth";
import { toast } from "@/components/ui/toast";
import { API_ORIGIN } from "@/lib/api-urls";

type Provider = "google" | "apple";

const providerNames: Record<Provider, string> = {
  google: "Google",
  apple: "Apple",
};

const linkStyles =
  "rounded-sm text-primary underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export default function LoginPage() {
  // The provider whose sign-in is starting, so both buttons wait for it
  const [pending, setPending] = useState<Provider | null>(null);

  // A sign-in that fails on Google's or Apple's side comes back as ?error=
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("error")) return;
    toast.add({
      title: "Sign-in didn't finish. Please try again.",
      type: "error",
    });
    url.searchParams.delete("error");
    window.history.replaceState(null, "", url);
  }, []);

  const signInWith = async (provider: Provider) => {
    setPending(provider);
    try {
      const { error } = await signIn.social({
        provider,
        callbackURL: `${API_ORIGIN}/post-login`,
        errorCallbackURL: `${window.location.origin}/login`,
      });
      // On success the browser is already leaving for the provider's page
      if (!error) return;
    } catch {
      // The shop's server couldn't be reached
    }
    setPending(null);
    toast.add({
      title: `Could not sign in with ${providerNames[provider]}. Please try again.`,
      type: "error",
    });
  };

  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <section className="flex flex-col justify-center px-6 py-12 sm:px-16 ">
        <div className="mx-auto w-full max-w-xs space-y-8 ">
          <BrandLogo className="mx-auto h-16" />

          <p className="text-muted-foreground text-center">
            To Get Started <br /> Sign In Below To Continue{" "}
          </p>

          <div className="space-y-3">
            <Button
              className="w-full rounded-md py-4"
              disabled={pending !== null}
              onClick={() => signInWith("google")}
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

            <Button
              className="w-full rounded-md py-4"
              // disabled={pending !== null}
              disabled={true}
              onClick={() => signInWith("apple")}
            >
              <Image
                src="/brand/Apple_dark.svg"
                alt=""
                width={14}
                height={14}
                className="size-3.5 object-contain"
              />
              Sign in with Apple
            </Button>
          </div>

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
          From our kitchen near the Chocolate Hills to your door.
        </p>
      </section>
    </main>
  );
}

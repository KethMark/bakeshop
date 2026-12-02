"use client";
import Image from "next/image";
import { IconBowlChopsticks } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { signIn } from "@/lib/auth";
import { API_ORIGIN } from "@/lib/api-urls";

export default function LoginPage() {
  const signInWithGoogle = async () => {
    const { data, error } = await signIn.social({
      provider: "google",
      callbackURL: `${API_ORIGIN}/post-login`,
    });

    if (error) {
      // error her
    }
  };

  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <section className="flex flex-col justify-center px-6 py-12 sm:px-16 ">
        <div className="mx-auto w-full max-w-xs space-y-8 ">
          <div className="flex items-center gap-2 justify-center">
            <IconBowlChopsticks className="size-7!" stroke={1.5} />
            <span className="text-2xl font-semibold">Sweet & Co.</span>
          </div>

          <p className="text-muted-foreground text-center">
            To Get Started <br /> Sign In Below To Continue{" "}
          </p>

          <div className="space-y-3">
            <Button
              className="w-full rounded-md py-4"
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

            <Button className="w-full rounded-md py-4">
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
        </div>
      </section>
      <section className="hidden items-center justify-center bg-muted lg:flex">
        <p className="text-muted-foreground">Illustration goes here</p>
      </section>
    </main>
  );
}

"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  IconAlertCircle,
  IconPhotoUp,
  IconSparkles,
} from "@tabler/icons-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { drawerToast } from "@/components/ui/toast";
import { useSession } from "@/lib/auth";
import {
  cakeErrorMessage,
  useCakeDraft,
  useCakeOptions,
  useReadCakePhoto,
  type CakeRequest,
} from "@/lib/custom-cakes";
import { cn } from "@/lib/utils";

import { CakeDetailsForm } from "./cake-details-form";

const steps = [
  {
    title: "Add a photo.",
    body: "Any cake you like, from Facebook, Pinterest or your phone.",
  },
  {
    title: "Check the details.",
    body: "Sugar fills them in. Pick the flavor and date, and change anything.",
  },
  {
    title: "Get your price.",
    body: "The shop confirms the price, usually within the day. Accept it to order, cash on delivery.",
  },
];

// /custom-cake, or /custom-cake?draft=CAKE-… to open a draft Sugar filled in
// (from a photo here, or in the chat)
export function CustomCakePage() {
  const router = useRouter();
  const pathname = usePathname();
  const draftCode = useSearchParams().get("draft");
  const { data: session, isPending: sessionPending } = useSession();
  const options = useCakeOptions();
  const draft = useCakeDraft(session ? draftCode : null);

  const loading =
    options.isPending ||
    sessionPending ||
    (!!session && !!draftCode && draft.isPending);

  return (
    <div className="mx-auto w-full max-w-6xl">
      <h1 className="text-2xl font-bold sm:text-3xl">Order a custom cake</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Send a photo of a cake you like. Sugar fills in the details, you change
        anything, and the shop sends you the final price.
      </p>

      {loading ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-[2fr_3fr]">
          <Skeleton className="aspect-square rounded-xl" />
          <Skeleton className="h-[36rem] rounded-xl" />
        </div>
      ) : options.isError ? (
        <Alert variant="destructive" className="mt-6">
          <IconAlertCircle aria-hidden="true" />
          <AlertTitle>Could not load the price list</AlertTitle>
          <AlertDescription>Refresh the page to try again.</AlertDescription>
        </Alert>
      ) : (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
          <div className="flex flex-col gap-6">
            <CakePhoto
              draft={draft.data ?? null}
              signedIn={!!session}
              onRead={(read) =>
                router.replace(
                  `${pathname}?draft=${encodeURIComponent(read.code)}`,
                )
              }
            />
            {!draft.data && <HowItWorks />}
          </div>
          {/* A new draft gets a fresh form */}
          <CakeDetailsForm
            key={draft.data?.code ?? "new"}
            options={options.data}
            draft={draft.data ?? null}
            signedIn={!!session}
          />
        </div>
      )}
    </div>
  );
}

type CakePhotoProps = {
  draft: CakeRequest | null;
  signedIn: boolean;
  onRead: (draft: CakeRequest) => void;
};

// The photo Sugar reads, with what Sugar saw. Drop or choose a photo, or
// take one on a phone.
function CakePhoto({ draft, signedIn, onRead }: CakePhotoProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const read = useReadCakePhoto();

  async function readPhoto(file: File | undefined) {
    if (!file) return;
    if (!signedIn) {
      drawerToast.add({ title: "Sign in to send a photo.", type: "warning" });
      return;
    }
    try {
      onRead(await read.mutateAsync(file));
    } catch (error) {
      drawerToast.add({
        title: cakeErrorMessage(
          error,
          "Sugar couldn't read the photo. Fill in the details instead.",
        ),
        type: "warning",
      });
    }
  }

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      className="sr-only"
      tabIndex={-1}
      onChange={(event) => {
        void readPhoto(event.target.files?.[0]);
        event.target.value = "";
      }}
    />
  );

  if (draft?.photo && !read.isPending) {
    return (
      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
            <Image
              src={draft.photo}
              unoptimized
              alt="Your cake photo"
              fill
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="object-cover"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="absolute top-3 right-3 bg-background"
              onClick={() => inputRef.current?.click()}
            >
              <IconPhotoUp data-icon="inline-start" /> Change photo
            </Button>
            {input}
          </div>
          {draft.sugarNotes && <SugarNotes text={draft.sugarNotes} />}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent>
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void readPhoto(event.dataTransfer.files[0]);
          }}
          className={cn(
            "flex aspect-square flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-brand-caramel/30 bg-brand-banner/50 p-6 text-center",
            dragging && "border-brand-caramel bg-brand-banner",
          )}
        >
          {read.isPending ? (
            <>
              <Spinner
                aria-hidden="true"
                className="size-8 text-brand-caramel"
                strokeWidth={1.5}
              />
              <p className="text-sm font-semibold">
                Sugar is reading your photo…
              </p>
              <p className="text-xs text-muted-foreground">
                This takes a few seconds.
              </p>
            </>
          ) : (
            <>
              <span className="flex size-14 items-center justify-center rounded-full bg-brand-banner text-brand-caramel">
                <IconPhotoUp className="size-7" stroke={1.5} />
              </span>
              <p className="text-sm font-semibold">
                Add a photo of a cake you like
              </p>
              <p className="text-xs text-muted-foreground">
                Drag it here, or choose one. JPG, PNG or WebP, up to 5 MB.
              </p>
              <Button
                type="button"
                className="rounded-full"
                onClick={() => inputRef.current?.click()}
              >
                <IconPhotoUp data-icon="inline-start" /> Choose a photo
              </Button>
            </>
          )}
          {input}
        </div>
        {draft?.sugarNotes && (
          <div className="mt-4">
            <SugarNotes text={draft.sugarNotes} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SugarNotes({ text }: { text: string }) {
  return (
    <p className="flex gap-2 rounded-xl bg-brand-banner p-3 text-sm text-brand-caramel">
      <IconSparkles className="mt-0.5 size-4 shrink-0" stroke={1.5} />
      <span>
        <span className="font-semibold">Sugar&apos;s read:</span> {text}
      </span>
    </p>
  );
}

function HowItWorks() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>How it works</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="flex flex-col gap-4">
          {steps.map((step, index) => (
            <li key={step.title} className="flex gap-3 text-sm">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                {index + 1}
              </span>
              <span>
                <span className="font-semibold">{step.title}</span>{" "}
                <span className="text-muted-foreground">{step.body}</span>
              </span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

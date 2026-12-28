"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { IconCheck, IconShieldCheck, IconSparkles } from "@tabler/icons-react";
import { z } from "zod";

import { LocationPicker } from "@/components/checkout/checkout-location-picker";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { drawerToast } from "@/components/ui/toast";
import { productApiIssues } from "@/lib/admin-products";
import { useReadRiderId, useSaveRider } from "@/lib/admin-riders";
import { DELIVERY_PROVINCE } from "@/lib/delivery-locations";
import {
  riderStepSchemas,
  SECOND_ID_TYPES,
  type RiderFormValues,
} from "@/lib/rider-schema";
import { cn } from "@/lib/utils";

import type { RiderDetails } from "./schema";

const steps = [
  "Account",
  "Valid ID",
  "Contact and home",
  "Emergency contact",
  "Verify",
];

type Errors = Partial<Record<keyof RiderFormValues, string[]>>;

// Fields the ID photo can fill
type FromId = "fullName" | "birthday" | "licenseNumber" | "licenseExpiresAt";

const day = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "long",
  timeZone: "UTC",
});

type RiderFormDialogProps = {
  // Editing a rider; null adds a new one
  editing: RiderDetails | null;
  // Adding details for a rider who has none yet
  email?: string;
  open: boolean;
  setOpen: (open: boolean) => void;
};

// Add rider and Edit details: five steps, from their Google account to the
// admin verifying them. The parent remounts it on each open (via key), so it
// starts from the saved details every time.
export function RiderFormDialog({
  editing,
  email,
  open,
  setOpen,
}: RiderFormDialogProps) {
  const profile = editing?.profile ?? null;
  const saveRider = useSaveRider(profile ? editing!.id : null);
  const readRiderId = useReadRiderId();

  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [fromId, setFromId] = useState<Set<FromId>>(new Set());
  const [idAddress, setIdAddress] = useState<string | null>(null);
  const [values, setValues] = useState<RiderFormValues>(() => ({
    email: editing?.email ?? email ?? "",
    fullName: profile?.fullName ?? editing?.name ?? "",
    birthday: profile?.birthday ?? "",
    licenseNumber: profile?.licenseNumber ?? "",
    licenseExpiresAt: profile?.licenseExpiresAt ?? "",
    secondIdType: profile?.secondIdType ?? "",
    secondIdNumber: profile?.secondIdNumber ?? "",
    mobile: profile?.mobile ?? "",
    street: profile?.street ?? "",
    barangay: profile?.barangay ?? "",
    city: profile?.city ?? "",
    province: profile?.province ?? DELIVERY_PROVINCE,
    plateNumber: profile?.plateNumber ?? "",
    emergencyName: profile?.emergencyName ?? "",
    emergencyRelationship: profile?.emergencyRelationship ?? "",
    emergencyPhone: profile?.emergencyPhone ?? "",
    emergencyConfirmed: !!profile?.emergencyConfirmedAt,
    consent: !!profile,
    verified: !!profile?.verifiedAt,
    hasSavedLicense: !!profile,
    hasSavedSecondId: !!profile?.photos.secondId,
  }));
  const firstName = values.fullName.trim().split(/\s+/)[0] || "the rider";
  const isLast = step === steps.length - 1;
  const busy = saveRider.isPending;

  function update(changes: Partial<RiderFormValues>) {
    setValues((current) => ({ ...current, ...changes }));
    // A field the admin changes no longer counts as filled by Sugar
    setFromId((current) => {
      const next = new Set(current);
      for (const name of Object.keys(changes)) next.delete(name as FromId);
      return next;
    });
  }

  // Fills what the model could read; the admin checks it against the photo
  async function readId(file: File) {
    try {
      const read = await readRiderId.mutateAsync(file);
      const found = Object.entries({
        fullName: read.fullName,
        birthday: read.birthday,
        licenseNumber: read.idNumber,
        licenseExpiresAt: read.expiresAt,
      }).filter((entry): entry is [FromId, string] => !!entry[1]);

      setValues((current) => ({ ...current, ...Object.fromEntries(found) }));
      setFromId(new Set(found.map(([name]) => name)));
      setIdAddress(read.address);
    } catch {
      // The banner says to type the details in
    }
  }

  function checkStep() {
    const result = riderStepSchemas[step].safeParse(values);
    setErrors(
      result.success
        ? {}
        : (z.flattenError(result.error as z.ZodError).fieldErrors as Errors),
    );
    return result.success;
  }

  async function save() {
    try {
      const { name } = await drawerToast.promise(
        saveRider.mutateAsync(values),
        {
          loading: { title: profile ? "Saving details..." : "Adding rider..." },
          success: ({ name }) => ({
            title: profile
              ? `${name}'s details saved.`
              : `${name} is now a rider.`,
            description: values.verified
              ? undefined
              : "They stay Pending, so they can't be given orders until verified.",
          }),
          error: (error: unknown) => ({
            title:
              productApiIssues(error).message ??
              "Could not save the rider. Please try again.",
          }),
        },
      );
      if (name) setOpen(false);
    } catch (error) {
      // Go back to the step with the first field the server named
      const { issues, fields } = productApiIssues(error);
      const first = issues[0]?.field;
      const at = riderStepSchemas.findIndex(
        (schema) => !!first && first in schema.shape,
      );
      if (at >= 0) setStep(at);
      setErrors(
        Object.fromEntries(
          Object.entries(fields).map(([name, { message }]) => [
            name,
            [message],
          ]),
        ),
      );
    }
  }

  function next() {
    if (!checkStep()) return;
    if (isLast) void save();
    else setStep(step + 1);
  }

  // A text, date or phone field
  function textField(
    name: Exclude<
      keyof RiderFormValues,
      | "licenseFront"
      | "licenseBack"
      | "secondId"
      | "secondIdType"
      | "emergencyConfirmed"
      | "consent"
      | "verified"
      | "hasSavedLicense"
      | "hasSavedSecondId"
    >,
    label: string,
    input: React.ComponentProps<typeof Input> = {},
  ) {
    const error = errors[name]?.[0];
    const id = `rider-${name}`;

    return (
      <Field data-invalid={!!error} className="gap-1.5">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <Input
          id={id}
          value={values[name]}
          onChange={(event) => update({ [name]: event.target.value })}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="rounded-md"
          {...input}
        />
        <FieldError id={`${id}-error`}>{error}</FieldError>
      </Field>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!busy) setOpen(nextOpen);
      }}
    >
      {/* Phones: full screen, with the steps and buttons fixed while the
          fields scroll. Laptops: wide, with the ID photos beside the fields */}
      <DialogContent className="h-dvh max-h-dvh max-w-none grid-rows-[auto_auto_minmax(0,1fr)_auto] gap-0 rounded-none p-0 sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:max-w-2xl sm:rounded-[min(var(--radius-4xl),24px)] lg:max-w-4xl">
        <DialogHeader className="border-b px-4 py-3 pr-14 sm:px-6 sm:py-4">
          <DialogTitle>
            {profile ? `Edit ${editing!.name}` : "Add a rider"}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {editing
              ? editing.email
              : "Their details come from a valid ID. Only admins can see them."}
          </DialogDescription>
        </DialogHeader>

        <div className="border-b px-4 py-3 sm:px-6">
          {/* Phones: one line and a bar. Wider: every step by name */}
          <div className="grid gap-2 sm:hidden">
            <p className="text-sm">
              <span className="text-muted-foreground">
                Step {step + 1} of {steps.length} ·{" "}
              </span>
              <span className="font-medium">{steps[step]}</span>
            </p>
            <Progress
              value={((step + 1) / steps.length) * 100}
              aria-label="Progress"
            />
          </div>
          <ol className="hidden items-center gap-2 sm:flex">
            {steps.map((title, index) => (
              <li
                key={title}
                className="flex flex-1 items-center gap-2 last:flex-none"
              >
                <button
                  type="button"
                  // Earlier steps only, so nothing is skipped
                  disabled={index >= step || busy}
                  onClick={() => {
                    setErrors({});
                    setStep(index);
                  }}
                  aria-current={index === step ? "step" : undefined}
                  className="flex items-center gap-2 text-sm whitespace-nowrap disabled:cursor-default"
                >
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full border text-xs tabular-nums",
                      index < step &&
                        "border-primary bg-primary text-primary-foreground",
                      index === step && "border-foreground font-semibold",
                      index > step && "text-muted-foreground",
                    )}
                  >
                    {index < step ? (
                      <IconCheck className="size-3.5" />
                    ) : (
                      index + 1
                    )}
                  </span>
                  <span
                    className={cn(
                      index === step ? "font-medium" : "text-muted-foreground",
                      index !== step && "max-lg:sr-only",
                    )}
                  >
                    {title}
                  </span>
                </button>
                {index < steps.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-px min-w-4 flex-1",
                      index < step ? "bg-primary" : "bg-border",
                    )}
                  />
                )}
              </li>
            ))}
          </ol>
        </div>

        <form
          id="rider-form"
          noValidate
          className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5"
          onSubmit={(event) => {
            event.preventDefault();
            next();
          }}
        >
          {step === 0 && (
            <FieldGroup className="max-w-md gap-3">
              {textField("email", "Google email", {
                type: "email",
                autoComplete: "off",
                placeholder: "e.g. juan.delacruz@gmail.com",
                // Riders added before details were asked for keep their account
                readOnly: !!editing || !!email,
              })}
              <FieldDescription className="text-xs">
                They need to have signed in to Whiskly once with Google. Their
                next sign-in opens the rider pages.
              </FieldDescription>
            </FieldGroup>
          )}

          {step === 1 && (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
              <div className="grid content-start gap-3">
                <p className="text-sm font-medium">
                  Driver&apos;s license{" "}
                  <span className="font-normal text-muted-foreground">
                    (front and back)
                  </span>
                </p>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
                  <IdPhoto
                    id="rider-licenseFront"
                    label="Front"
                    file={values.licenseFront}
                    savedUrl={profile?.photos.licenseFront ?? null}
                    error={errors.licenseFront?.[0]}
                    onChange={(file) => {
                      // New license photos need verifying again
                      update({ licenseFront: file, verified: false });
                      if (file) void readId(file);
                    }}
                  />
                  <IdPhoto
                    id="rider-licenseBack"
                    label="Back"
                    file={values.licenseBack}
                    savedUrl={profile?.photos.licenseBack ?? null}
                    error={errors.licenseBack?.[0]}
                    onChange={(file) =>
                      update({ licenseBack: file, verified: false })
                    }
                  />
                </div>
                <p className="flex items-center gap-2 rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                  <IconShieldCheck
                    className="size-4 shrink-0"
                    aria-hidden="true"
                  />
                  Stored privately. Only admins can open it.
                </p>
              </div>

              <div className="grid content-start gap-4">
                {readRiderId.isPending ? (
                  <Note>
                    <Spinner aria-hidden="true" className="shrink-0" />
                    Sugar is reading the ID...
                  </Note>
                ) : readRiderId.isError ? (
                  <Note>
                    Couldn&apos;t read the ID. Type the details in from the
                    photo.
                  </Note>
                ) : fromId.size > 0 ? (
                  <Note className="border-brand-caramel/30 bg-brand-banner">
                    <IconSparkles
                      className="size-4 shrink-0 text-brand-caramel"
                      aria-hidden="true"
                    />
                    <span>
                      Sugar filled these from the photo.{" "}
                      <strong>Check each one against the ID</strong> before
                      going on.
                    </span>
                  </Note>
                ) : (
                  !values.licenseFront && (
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      <IconSparkles
                        className="size-4 shrink-0 text-brand-caramel"
                        aria-hidden="true"
                      />
                      Add the front photo and Sugar fills in the name, birthday
                      and license details. You can still type them in.
                    </p>
                  )
                )}
                {textField("fullName", "Full name", { autoComplete: "off" })}
                <div className="grid gap-4">
                  {textField("birthday", "Birthday", { type: "date" })}
                  {textField("licenseNumber", "License number", {
                    autoComplete: "off",
                    placeholder: "e.g. G01-96-123456",
                  })}
                  {textField("licenseExpiresAt", "License expires", {
                    type: "date",
                  })}
                  <Field className="gap-1.5">
                    <FieldLabel htmlFor="rider-secondIdType" className="gap-1">
                      Second ID
                      <span className="font-normal text-muted-foreground">
                        (optional)
                      </span>
                    </FieldLabel>
                    <Select
                      value={values.secondIdType}
                      onValueChange={(type) =>
                        update({
                          secondIdType: (type ??
                            "") as RiderFormValues["secondIdType"],
                        })
                      }
                    >
                      <SelectTrigger
                        id="rider-secondIdType"
                        className="w-full rounded-md"
                      >
                        <SelectValue>
                          {(type: string) => type || "None"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent
                        alignItemWithTrigger={false}
                        side="bottom"
                        sideOffset={4}
                        className="w-(--anchor-width)"
                      >
                        <SelectGroup>
                          <SelectItem value="">None</SelectItem>
                          {SECOND_ID_TYPES.map((type) => (
                            <SelectItem key={type} value={type}>
                              {type}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
                {values.secondIdType && (
                  <div className="grid gap-4">
                    {textField(
                      "secondIdNumber",
                      `${values.secondIdType} number`,
                      {
                        autoComplete: "off",
                      },
                    )}
                    <IdPhoto
                      id="rider-secondId"
                      label={`${values.secondIdType} photo`}
                      file={values.secondId}
                      savedUrl={profile?.photos.secondId ?? null}
                      error={errors.secondId?.[0]}
                      onChange={(file) => update({ secondId: file })}
                      small
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
              {textField("mobile", "Mobile number", {
                type: "tel",
                autoComplete: "off",
                placeholder: "09171234567",
              })}
              {textField("plateNumber", "Motorbike plate number", {
                autoComplete: "off",
                placeholder: "e.g. 123 ABC",
              })}
              <Field
                data-invalid={!!errors.barangay}
                className="gap-1.5 sm:col-span-2"
              >
                <FieldLabel htmlFor="rider-location">
                  Home: province, city or municipality, barangay
                </FieldLabel>
                <LocationPicker
                  id="rider-location"
                  value={values}
                  invalid={!!errors.barangay}
                  describedBy={
                    errors.barangay ? "rider-location-error" : undefined
                  }
                  onChange={update}
                />
                <FieldError id="rider-location-error">
                  {errors.barangay?.[0]}
                </FieldError>
              </Field>
              <div className="sm:col-span-2">
                {textField("street", "House no., street, or purok", {
                  autoComplete: "off",
                  placeholder: "e.g. Purok 2",
                })}
              </div>
              {idAddress && (
                <p className="text-xs text-muted-foreground sm:col-span-2">
                  Address on the ID: {idAddress}
                </p>
              )}
            </FieldGroup>
          )}

          {step === 3 && (
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
              {textField("emergencyName", "Emergency contact's name", {
                autoComplete: "off",
              })}
              {textField("emergencyRelationship", "Relationship", {
                autoComplete: "off",
                placeholder: "e.g. Mother",
              })}
              {textField("emergencyPhone", "Their mobile number", {
                type: "tel",
                autoComplete: "off",
                placeholder: "09171234567",
              })}
              <div className="sm:col-span-2">
                <CheckRow
                  id="rider-emergencyConfirmed"
                  checked={values.emergencyConfirmed}
                  onChange={(emergencyConfirmed) =>
                    update({ emergencyConfirmed })
                  }
                  title="Confirmed by phone"
                >
                  I called this number and they confirmed they know {firstName}.
                  We don&apos;t ask for their ID, since it&apos;s a third
                  person&apos;s private information.
                </CheckRow>
              </div>
            </FieldGroup>
          )}

          {step === 4 && (
            <div className="grid gap-4 lg:grid-cols-2 lg:gap-8">
              <dl className="grid content-start gap-3 rounded-lg bg-muted/60 p-4 text-sm">
                <Summary label="Name">{values.fullName}</Summary>
                <Summary label="Driver's license">
                  {values.licenseNumber} · expires{" "}
                  {values.licenseExpiresAt &&
                    day.format(new Date(values.licenseExpiresAt))}
                </Summary>
                {values.secondIdType && (
                  <Summary label={values.secondIdType}>
                    {values.secondIdNumber}
                  </Summary>
                )}
                <Summary label="Mobile and plate">
                  {values.mobile} · {values.plateNumber.toUpperCase()}
                </Summary>
                <Summary label="Home">
                  {values.street}, {values.barangay}, {values.city}
                </Summary>
                <Summary label="Emergency contact">
                  {values.emergencyName} ({values.emergencyRelationship}) ·{" "}
                  {values.emergencyPhone}
                  {values.emergencyConfirmed ? (
                    <span className="block text-xs text-green-700 dark:text-green-400">
                      Confirmed by phone
                    </span>
                  ) : (
                    <span className="block text-xs text-amber-700 dark:text-amber-400">
                      Not called yet
                    </span>
                  )}
                </Summary>
              </dl>

              <div className="grid content-start gap-3">
                <CheckRow
                  id="rider-consent"
                  checked={values.consent}
                  onChange={(consent) => update({ consent })}
                  error={errors.consent?.[0]}
                  title="The rider agrees"
                >
                  {firstName} agreed to Whiskly keeping these details and ID
                  photos for deliveries. They&apos;re deleted a year after they
                  stop riding for the shop.
                </CheckRow>
                <CheckRow
                  id="rider-verified"
                  checked={values.verified}
                  onChange={(verified) => update({ verified })}
                  error={errors.verified?.[0]}
                  title="Verify"
                >
                  I compared the ID photo with {firstName} in person. Leave this
                  unticked to save them as Pending; Pending riders can&apos;t be
                  given orders.
                </CheckRow>
              </div>
            </div>
          )}
        </form>

        <DialogFooter className="flex-row border-t px-4 py-3 sm:px-6 sm:py-4">
          <Button
            type="button"
            variant="outline"
            className="flex-1 rounded-md sm:flex-none"
            disabled={busy}
            onClick={() => {
              setErrors({});
              if (step === 0) setOpen(false);
              else setStep(step - 1);
            }}
          >
            {step === 0 ? "Cancel" : "Back"}
          </Button>
          <Button
            type="submit"
            form="rider-form"
            disabled={busy || readRiderId.isPending}
            aria-busy={busy}
            className="flex-1 rounded-md sm:ml-auto sm:flex-none"
          >
            {!isLast
              ? `Next: ${steps[step + 1]}`
              : busy
                ? "Saving..."
                : profile
                  ? "Save details"
                  : "Add rider"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Note({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <p
      role="status"
      className={cn(
        "flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm",
        className,
      )}
    >
      {children}
    </p>
  );
}

function Summary({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  );
}

function CheckRow({
  id,
  checked,
  onChange,
  error,
  title,
  children,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <FieldLabel htmlFor={id} className={cn(error && "border-destructive!")}>
        <Field orientation="horizontal" data-invalid={!!error} className="p-3!">
          <Checkbox
            id={id}
            checked={checked}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-error` : undefined}
            onCheckedChange={(next) => onChange(next === true)}
          />
          <FieldContent>
            <FieldTitle>{title}</FieldTitle>
            <FieldDescription className="text-xs">{children}</FieldDescription>
          </FieldContent>
        </Field>
      </FieldLabel>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

// One ID photo: the newly chosen file, or else the saved one, with a picker
function IdPhoto({
  id,
  label,
  file,
  savedUrl,
  error,
  onChange,
  small = false,
}: {
  id: string;
  label: string;
  file: File | undefined;
  savedUrl: string | null;
  error?: string;
  onChange: (file: File | undefined) => void;
  small?: boolean;
}) {
  const preview = useMemo(() => file && URL.createObjectURL(file), [file]);

  // Frees the local URL when the file changes or the dialog closes
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const src = file ? preview : savedUrl;

  return (
    <Field data-invalid={!!error} className="gap-1.5">
      <label
        htmlFor={id}
        className={cn(
          "relative grid cursor-pointer place-items-center overflow-hidden rounded-lg border border-dashed bg-muted/40 text-xs text-muted-foreground hover:bg-muted",
          small ? "aspect-[3/1]" : "aspect-[8/5]",
          error && "border-destructive",
        )}
      >
        {src ? (
          // A local blob or a short-lived signed link, so next/image can't load it
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={`${label} of the ID`}
            className="size-full object-cover"
          />
        ) : (
          <span>Add photo</span>
        )}
        <span className="absolute right-2 bottom-2 rounded-full bg-background/90 px-2 py-0.5 text-xs font-medium text-foreground shadow-sm">
          {src ? `${label} · Replace` : label}
        </span>
      </label>
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.files?.[0])}
      />
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </Field>
  );
}

"use client";

import { useState } from "react";
import { IconChevronDown, IconMapPin } from "@tabler/icons-react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DELIVERY_PROVINCE,
  deliveryLocations,
  type DeliveryLocation,
} from "@/lib/delivery-locations";
import { cn, matchEveryWord } from "@/lib/utils";

type Step = keyof DeliveryLocation;

const steps: { name: Step; label: string; search: string }[] = [
  { name: "province", label: "Province", search: "Search province" },
  { name: "city", label: "City", search: "Search city or municipality" },
  { name: "barangay", label: "Barangay", search: "Search barangay" },
];

type LocationPickerProps = {
  id: string;
  value: DeliveryLocation;
  invalid: boolean;
  describedBy?: string;
  onChange: (value: DeliveryLocation) => void;
};

// One field for province, city and barangay that opens a step-by-step list,
// like the address pickers on Shopee and Lazada
export function LocationPicker({
  id,
  value,
  invalid,
  describedBy,
  onChange,
}: LocationPickerProps) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("city");

  const options =
    step === "province"
      ? [DELIVERY_PROVINCE]
      : step === "city"
        ? Object.keys(deliveryLocations)
        : (deliveryLocations[value.city] ?? []);

  const summary = [value.province, value.city, value.barangay]
    .filter(Boolean)
    .join(", ");

  function handleOpenChange(nextOpen: boolean) {
    // Pick up where the customer left off
    if (nextOpen) setStep(value.city && !value.barangay ? "barangay" : "city");
    setOpen(nextOpen);
  }

  function handleSelect(option: string) {
    if (step === "province") {
      setStep("city");
      return;
    }

    if (step === "city") {
      onChange({ province: DELIVERY_PROVINCE, city: option, barangay: "" });
      setStep("barangay");
      return;
    }

    onChange({ ...value, barangay: option });
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        id={id}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={cn(
          "flex h-8 w-full min-w-0 items-center gap-2 rounded-md border border-input bg-input/30 px-2.5 text-left text-sm outline-none transition-colors",
          "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive!",
        )}
      >
        <IconMapPin
          className="size-4 shrink-0 text-muted-foreground"
          stroke={1.5}
          aria-hidden="true"
        />
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            !summary && "text-muted-foreground",
          )}
        >
          {summary || "Province, city, barangay"}
        </span>
        <IconChevronDown
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-(--anchor-width) min-w-72 gap-2 rounded-2xl p-2"
      >
        <Tabs value={step} onValueChange={(next) => setStep(next as Step)}>
          <TabsList variant="line" className="w-full">
            {steps.map(({ name, label }) => (
              <TabsTrigger
                key={name}
                value={name}
                disabled={name === "barangay" && !value.city}
                className="min-w-0 text-xs"
              >
                <span className="truncate">
                  {name === "province"
                    ? DELIVERY_PROVINCE
                    : value[name] || label}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {step === "province" && (
          <p className="px-2 text-xs text-muted-foreground">
            We deliver within Bohol for now.
          </p>
        )}

        <Command
          key={step + value.city}
          filter={matchEveryWord}
          className="rounded-xl p-0"
        >
          <CommandInput
            autoFocus
            placeholder={steps.find(({ name }) => name === step)?.search}
            className="text-base sm:text-sm"
          />
          <CommandList className="mt-1 max-h-[min(16rem,40dvh)]">
            <CommandEmpty>No match in Bohol.</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option}
                  value={option}
                  keywords={[option]}
                  data-checked={step === "province" || value[step] === option}
                  onSelect={() => handleSelect(option)}
                  className="cursor-pointer"
                >
                  {option}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

"use client";

import { useState } from "react";
import {
  IconAlertCircle,
  IconCalendar,
  IconDots,
  IconPencil,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlus,
  IconRepeat,
  IconTrash,
} from "@tabler/icons-react";

import { EmptyBanner } from "@/components/bakeshop/empty-banner";
import { ProductImage } from "@/components/bakeshop/product-image";
import { Paged } from "@/components/customers/paged-list";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { drawerToast } from "@/components/ui/toast";
import { useProducts } from "@/hooks/use-products";
import { productApiIssues } from "@/lib/admin-products";
import type { Product } from "@/lib/products";
import {
  promoDay,
  useAdminPromos,
  useDeletePromo,
  useSetPromoActive,
  type AdminPromo,
} from "@/lib/promos";
import { PromoFormDialog } from "./promo-form-dialog";

const statusStyles: Record<AdminPromo["status"], string> = {
  "Showing now":
    "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
  Scheduled:
    "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  Off: "bg-muted text-muted-foreground",
  Ended: "bg-muted text-muted-foreground",
};

function saveErrorTitle(error: unknown) {
  return {
    title:
      productApiIssues(error).message ??
      "Could not save the change. Please try again.",
  };
}

// The admin Promotions page: slides the shop adds to the home page banner
export function Promotions() {
  const { data: products, isLoadingError: productsFailed } = useProducts({
    fresh: true,
  });
  const { data: promos, isError } = useAdminPromos();
  const [formOpen, setFormOpen] = useState(false);
  // A new key each time the form opens, so it starts empty
  const [formKey, setFormKey] = useState(0);

  const newPromo = (
    <Button
      className="rounded-md"
      disabled={!products}
      onClick={() => {
        setFormKey((key) => key + 1);
        setFormOpen(true);
      }}
    >
      <IconPlus data-icon="inline-start" />
      New promo
    </Button>
  );

  return (
    // Bottom room so the Sugar button doesn't cover the last promo
    <div className="flex flex-col gap-6 p-4 pb-24 lg:p-6 lg:pb-24">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs tracking-widest text-muted-foreground uppercase">
            Catalog Workspace
          </p>
          <h1 className="font-serif text-4xl">Promotions</h1>
          <p className="text-xs text-muted-foreground">
            Discount a product or category and show it in the home page banner.
          </p>
        </div>
        {newPromo}
      </div>

      {isError || productsFailed ? (
        <Alert variant="destructive">
          <IconAlertCircle aria-hidden="true" />
          <AlertTitle>Could not load promos</AlertTitle>
          <AlertDescription>Refresh to try again.</AlertDescription>
        </Alert>
      ) : !promos || !products ? (
        <Skeleton className="h-60 w-full rounded-xl" />
      ) : promos.length === 0 ? (
        <EmptyBanner
          title="No promos yet"
          description="Give a product or a category a discount and it shows first in the home page banner."
        />
      ) : (
        <Card className="gap-0 py-0">
          <Paged items={promos} label="promos">
            {(page) => (
              <ul className="divide-y">
                {page.map((promo) => (
                  <PromoRow key={promo.id} promo={promo} products={products} />
                ))}
              </ul>
            )}
          </Paged>
        </Card>
      )}

      <p className="text-xs text-muted-foreground">
        After your promos, the banner keeps showing its automatic slides:
        welcome, best sellers, new and seasonal.
      </p>

      {products && (
        <PromoFormDialog
          key={formKey}
          products={products}
          id={null}
          open={formOpen}
          setOpen={setFormOpen}
        />
      )}
    </div>
  );
}

function PromoRow({
  promo,
  products,
}: {
  promo: AdminPromo;
  products: Product[];
}) {
  const setActive = useSetPromoActive(promo.id);
  const [formOpen, setFormOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { status } = promo;
  const ended = status === "Ended";
  const photo = products.find(({ id }) => id === promo.productId);
  const soldOut = !products.some(
    ({ id, category, stock }) =>
      stock > 0 &&
      (promo.category ? category === promo.category : id === promo.productId),
  );
  const badge = (className: string) => (
    <Badge className={`${statusStyles[status]} ${className}`}>{status}</Badge>
  );

  function openForm() {
    setFormKey((key) => key + 1);
    setFormOpen(true);
  }

  // Ended promos run again as a new one; the others turn on or off
  const toggle = ended
    ? { label: "Run again", icon: IconRepeat }
    : promo.active
      ? { label: "Turn off", icon: IconPlayerPause }
      : { label: "Turn on", icon: IconPlayerPlay };

  function handleToggle() {
    if (ended) {
      openForm();
      return;
    }
    drawerToast
      .promise(setActive.mutateAsync(!promo.active), {
        loading: { title: "Saving..." },
        success: {
          title: promo.active ? "Promo turned off." : "Promo turned on.",
        },
        error: saveErrorTitle,
      })
      // The toast already shows what went wrong
      .catch(() => {});
  }

  return (
    <li className="flex items-center gap-4 p-4">
      <span className="relative isolate size-16 shrink-0 overflow-hidden rounded-lg bg-muted">
        {photo && <ProductImage src={photo.image} alt="" className="p-2" />}
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold wrap-anywhere">{promo.headline}</p>
        <p className="text-xs text-muted-foreground">
          {promo.category ? `All ${promo.category}` : photo?.name} ·{" "}
          {promo.discount > 0 ? `${promo.discount}% off` : "No discount yet"}
        </p>
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <IconCalendar className="size-3.5 shrink-0" />
          {promo.endsOn
            ? `${promoDay(promo.startsOn)} – ${promoDay(promo.endsOn)}`
            : `From ${promoDay(promo.startsOn)}, no end date`}
        </p>
        {soldOut && status === "Showing now" && (
          <p className="mt-1 text-xs text-destructive">
            Sold out, so the banner skips it for now.
          </p>
        )}
        {badge("mt-2 sm:hidden")}
      </div>

      {badge("max-sm:hidden")}
      <Button
        variant="outline"
        size="sm"
        className="rounded-md max-sm:hidden"
        disabled={setActive.isPending}
        onClick={handleToggle}
      >
        {toggle.label}
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Options for ${promo.headline}`}
            >
              <IconDots />
            </Button>
          }
        />
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            {!ended && (
              <DropdownMenuItem onClick={openForm}>
                <IconPencil stroke={1.5} />
                Edit
              </DropdownMenuItem>
            )}
            {/* On phones the button beside this menu is hidden */}
            <DropdownMenuItem
              className="sm:hidden"
              disabled={setActive.isPending}
              onClick={handleToggle}
            >
              <toggle.icon stroke={1.5} />
              {toggle.label}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setDeleteOpen(true)}
            >
              <IconTrash stroke={1.5} />
              Delete
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <PromoFormDialog
        key={formKey}
        products={products}
        id={ended ? null : promo.id}
        initial={promo}
        open={formOpen}
        setOpen={setFormOpen}
      />
      <DeletePromoDialog
        promo={promo}
        open={deleteOpen}
        setOpen={setDeleteOpen}
      />
    </li>
  );
}

function DeletePromoDialog({
  promo,
  open,
  setOpen,
}: {
  promo: AdminPromo;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const deletePromo = useDeletePromo(promo.id);

  async function handleDelete() {
    try {
      await drawerToast.promise(deletePromo.mutateAsync(undefined), {
        loading: { title: "Deleting promo..." },
        success: { title: "Promo deleted." },
        error: saveErrorTitle,
      });
    } catch {
      // The toast already shows what went wrong
    }

    setOpen(false);
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!deletePromo.isPending) setOpen(nextOpen);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this promo?</AlertDialogTitle>
          <AlertDialogDescription>
            &quot;{promo.headline}&quot; leaves the banner for good. The product
            itself stays on the menu.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel
            className="rounded-md"
            disabled={deletePromo.isPending}
          >
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            className="rounded-md"
            disabled={deletePromo.isPending}
            onClick={handleDelete}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

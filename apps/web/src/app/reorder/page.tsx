import React from "react";
import { createClient } from "@/utils/supabase/server";
import {
  computeTrackedProductState,
  getProductByIdOrSku,
  type TrackedProductRow,
} from "@/utils/tracker";
import ReorderClient from "./reorder-client";

export const metadata = {
  title: "Reorder Supplies — OxiSureTech Solutions",
  description:
    "Reorder your OxiSureTech Solutions oxygen tubing with your personalized timing discount.",
};

export default async function ReorderPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let initialProductId = "prod-001";
  let initialQuantity = 1;
  let reorderDaysLeft = 60;

  if (user) {
    const { data: latestTracked } = await supabase
      .from("tracked_products")
      .select("*")
      .eq("user_id", user.id)
      .is("managed_person_id", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latestTracked) {
      const row = latestTracked as TrackedProductRow;
      const product = getProductByIdOrSku(row.product_id);
      initialProductId = product.id;
      initialQuantity = Math.max(1, row.quantity ?? 1);
      const tracker = computeTrackedProductState(row, product.replacementIntervalDays);
      reorderDaysLeft = tracker.reorderDaysLeft;
    }
  }

  return (
    <ReorderClient
      initialProductId={initialProductId}
      initialQuantity={initialQuantity}
      reorderDaysLeft={reorderDaysLeft}
      isAuthenticated={!!user}
    />
  );
}

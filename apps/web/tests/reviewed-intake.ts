import { MEDIA_RIGHTS } from "@/lib/media-rights";

// The original catalogue is a fixed baseline. New gallery rows must be
// accounted for independently by the reviewed intake registry.
export const reviewedIntake = MEDIA_RIGHTS.filter((asset) =>
  asset.notes.startsWith("V1.6 reviewed intake;")
);
export const verifiedIntake = reviewedIntake.filter(
  (asset) => asset.reviewStatus === "verified"
);

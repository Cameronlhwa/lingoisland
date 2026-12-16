export const TESTING_EMAIL = "ourlingoisland@gmail.com";
export const PREVIEW_STORAGE_KEY = "lingo_onboarding_preview_v1";

export function previewStorageKey(firstLevel: "control" | "test" = "control", dragReply: "control" | "test" = "control", course: "control" | "test" = "control") {
 // Short lessons ignore both standard-course experiment settings.
 if (course === "test") return PREVIEW_STORAGE_KEY + "_short";
 const base = firstLevel === "test" ? `${PREVIEW_STORAGE_KEY}_first_level_test` : PREVIEW_STORAGE_KEY;
 return dragReply === "test" ? `${base}_drag_reply_test` : base;
}

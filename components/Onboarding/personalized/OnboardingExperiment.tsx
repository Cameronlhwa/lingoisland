"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import OnboardingLoading from "./OnboardingLoading";
import { useAnalytics } from "@/lib/posthog/client";
import {
  RECEIPT_FLAG,
  SIMPLE_QUESTIONS_FLAG,
  MINI_LESSON_ONBOARDING_FLAG,
  FIRST_LEVEL_TEST_FLAG,
  DRAG_REPLY_FLAG,
  SKIP_STARTING_POINT_FLAG,
  onboardingVariant,
  firstLevelVariant,
  type OnboardingVariant,
  type FirstLevelVariant,
} from "@/lib/onboarding/personalized/experiment";
type Arm = FirstLevelVariant;
function arm(value:unknown):Arm|undefined { return value==="test"||value==="control"?value:undefined; }
const Context = createContext<OnboardingVariant>("control");
const FirstLevelContext = createContext<FirstLevelVariant>("control");
const DragReplyContext = createContext<FirstLevelVariant>("control");
export const useDragReplyVariant = () => useContext(DragReplyContext);
const StartingPointContext = createContext<Arm | undefined>(undefined);
const ValidFlags = createContext<{ receipt?: Arm; questions?: Arm; mini?: Arm; first?: Arm; drag?: Arm }>({});
export const useValidFlags = () => useContext(ValidFlags);
export const useSimpleQuestions = () => useValidFlags().questions === "test";
export const useStartingPointVariant = () => useContext(StartingPointContext);
const PreviewContext = createContext(false);
export const useIsOnboardingPreview = () => useContext(PreviewContext);
export const useOnboardingVariant = () => useContext(Context);
export const useFirstLevelVariant = () => useContext(FirstLevelContext);
export function OnboardingPreview({
  children,
  receipt,
  questions = "control",
  course = "control",
  firstLevel = "control",
  dragReply = "control",
}: {
  receipt?: Arm;
  children: ReactNode;
  questions?: Arm;
  course?: FirstLevelVariant;
  firstLevel?: FirstLevelVariant;
  dragReply?: FirstLevelVariant;
}) {
  return (
    <StartingPointContext.Provider value={course}>
    <DragReplyContext.Provider value={dragReply}>
      <PreviewContext.Provider value={true}>
        <Context.Provider value="test">
          <FirstLevelContext.Provider value={firstLevel}>
            <ValidFlags.Provider value={{ questions, receipt }}>{children}</ValidFlags.Provider>
          </FirstLevelContext.Provider>
        </Context.Provider>
      </PreviewContext.Provider>
    </DragReplyContext.Provider>
    </StartingPointContext.Provider>
  );
}
/** Resolve independent flags before mounting; lock through identification and reloads. */
export function OnboardingExperiment({ children }: { children: ReactNode }) {
  const { posthog } = useAnalytics();
  const [assignment, setAssignment] = useState<{
    receipt?: Arm;
    questions?: Arm;
    mini?: Arm;
    onboarding: OnboardingVariant;
    firstLevel: FirstLevelVariant;
    dragReply: FirstLevelVariant;
    startingPoint?: Arm;
    first?: Arm;
    drag?: Arm;
  } | null>(null);
  const locked = useRef(false);
  useEffect(() => {
    const unsubscribe = posthog?.onFeatureFlags((_keys, values, context) => {
      if (locked.current) return;
      const mini = context?.errorsLoading
        ? undefined
        : values[MINI_LESSON_ONBOARDING_FLAG];
      const first = context?.errorsLoading
        ? undefined
        : values[FIRST_LEVEL_TEST_FLAG];
      locked.current = true;
      // The flow captures exposure only after choosing its persisted assignment.
      setAssignment({
        receipt: context?.errorsLoading ? undefined : arm(values[RECEIPT_FLAG]),
        questions: context?.errorsLoading ? undefined : arm(values[SIMPLE_QUESTIONS_FLAG]),
        mini: arm(mini),
        first: arm(first),
        drag: context?.errorsLoading ? undefined : arm(values[DRAG_REPLY_FLAG]),
        onboarding: onboardingVariant(mini),
        firstLevel: firstLevelVariant(first),
        dragReply: firstLevelVariant(
          context?.errorsLoading ? undefined : values[DRAG_REPLY_FLAG],
        ),
        startingPoint: context?.errorsLoading
          ? undefined
          : arm(values[SKIP_STARTING_POINT_FLAG]),
      });
    });
    const timer = setTimeout(() => {
      if (!locked.current) {
        locked.current = true;
        setAssignment({
          onboarding: "control",
          firstLevel: "control",
          dragReply: "control",
        });
      }
    }, 2500);
    return () => {
      clearTimeout(timer);
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [posthog]);
  if (!assignment) return <OnboardingLoading />;
  return (
    <ValidFlags.Provider value={assignment}>
        <StartingPointContext.Provider value={assignment.startingPoint}>
          <DragReplyContext.Provider value={assignment.dragReply}>
            <Context.Provider value={assignment.onboarding}>
              <FirstLevelContext.Provider value={assignment.firstLevel}>
                {children}
              </FirstLevelContext.Provider>
            </Context.Provider>
          </DragReplyContext.Provider>
        </StartingPointContext.Provider>
    </ValidFlags.Provider>
  );
}

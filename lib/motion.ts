import type { Transition, Variants } from "motion/react"

export const MOTION_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

export const panelTransition: Transition = {
  duration: 0.16,
  ease: MOTION_EASE,
}

export const responsiveMotionTransition: Transition = {
  duration: 0.18,
  ease: MOTION_EASE,
}

export const reducedMotionTransition: Transition = {
  duration: 0.01,
}

export const fadeUpVariants: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: panelTransition,
  },
  exit: {
    opacity: 0,
    pointerEvents: "none",
    y: 12,
    transition: {
      duration: 0.14,
      ease: "easeInOut",
    },
  },
}

export const fadeVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      duration: 0.24,
      ease: MOTION_EASE,
    },
  },
  exit: {
    opacity: 0,
    transition: {
      duration: 0.18,
      ease: "easeInOut",
    },
  },
}

export const slideLeftVariants: Variants = {
  hidden: { opacity: 0, x: -24 },
  visible: {
    opacity: 1,
    x: 0,
    transition: panelTransition,
  },
  exit: {
    opacity: 0,
    pointerEvents: "none",
    x: -14,
    transition: {
      duration: 0.14,
      ease: "easeInOut",
    },
  },
}

export const slideUpVariants: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: panelTransition,
  },
  exit: {
    opacity: 0,
    y: 16,
    transition: {
      duration: 0.14,
      ease: "easeInOut",
    },
  },
}

export const scaleFadeVariants: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: responsiveMotionTransition,
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    transition: {
      duration: 0.12,
      ease: "easeInOut",
    },
  },
}

export const staggerContainerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.035,
      delayChildren: 0.04,
    },
  },
}

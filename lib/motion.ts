import type { Transition, Variants } from "motion/react"

export const MOTION_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

export const panelTransition: Transition = {
  duration: 0.34,
  ease: MOTION_EASE,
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
    y: 12,
    transition: {
      duration: 0.2,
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
    x: -14,
    transition: {
      duration: 0.2,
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
      duration: 0.2,
      ease: "easeInOut",
    },
  },
}

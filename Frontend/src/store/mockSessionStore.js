import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

/**
 * The running mock-test session and the last finished result, kept in
 * sessionStorage so a refresh does not lose an attempt. Questions here never
 * contain answers or solutions; those only arrive after grading.
 *
 * session: { config, questions, answers: {id: letter}, flags: {id: true},
 *            current, startedAt, deadline|null, graded: {id: gradeItem} }
 */
export const useMockSessionStore = create(
  persist(
    (set) => ({
      session: null,
      lastResult: null,

      start: (session) => set({ session: { answers: {}, flags: {}, graded: {}, current: 0, ...session } }),
      answer: (id, letter) =>
        set((s) => (s.session ? { session: { ...s.session, answers: { ...s.session.answers, [id]: letter } } } : s)),
      clearAnswer: (id) =>
        set((s) => {
          if (!s.session) return s
          const { [id]: _drop, ...rest } = s.session.answers
          return { session: { ...s.session, answers: rest } }
        }),
      toggleFlag: (id) =>
        set((s) => {
          if (!s.session) return s
          const flags = { ...s.session.flags }
          if (flags[id]) delete flags[id]
          else flags[id] = true
          return { session: { ...s.session, flags } }
        }),
      setGraded: (id, item) =>
        set((s) => (s.session ? { session: { ...s.session, graded: { ...s.session.graded, [id]: item } } } : s)),
      goto: (i) =>
        set((s) =>
          s.session
            ? { session: { ...s.session, current: Math.min(Math.max(0, i), s.session.questions.length - 1) } }
            : s
        ),
      finish: (lastResult) => set({ session: null, lastResult }),
      discard: () => set({ session: null }),
    }),
    {
      name: 'acbd-mocktest-session',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({ session: s.session, lastResult: s.lastResult }),
    }
  )
)

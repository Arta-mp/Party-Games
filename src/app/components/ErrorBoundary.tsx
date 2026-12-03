import { Component, type ErrorInfo, type ReactNode } from 'react';
import { translate } from '@/i18n';
import { useSettings } from '../settings';
import { IconAlert } from '@/ui/icons';

/**
 * Last line of defence: a screen that crashes while rendering shows a way back instead of leaving the
 * whole app blank. Resets when the route changes (`resetKey`).
 */
export class ErrorBoundary extends Component<
  { children: ReactNode; resetKey: string },
  { error: Error | null; key: string }
> {
  state = { error: null as Error | null, key: this.props.resetKey };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  static getDerivedStateFromProps(props: { resetKey: string }, state: { error: Error | null; key: string }) {
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null;
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    const lang = useSettings.getState().lang;
    const t = (k: string) => translate(lang, k);
    return (
      <main
        className="bg-bg text-text flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center"
        role="alert"
      >
        <IconAlert size={40} className="text-muted" />
        <h1 className="text-xl font-semibold">{t('app.crashed')}</h1>
        <p className="text-muted max-w-xs text-sm leading-7">{t('app.crashedHint')}</p>
        <div className="flex gap-2">
          <button
            type="button"
            className="bg-brand text-brand-ink pressable h-12 rounded-[14px] px-5 font-semibold"
            onClick={() => history.back()}
          >
            {t('common.back')}
          </button>
          <button
            type="button"
            className="border-hairline bg-surface-2 pressable h-12 rounded-2xl border px-5 font-bold"
            onClick={() => location.reload()}
          >
            {t('app.reload')}
          </button>
        </div>
      </main>
    );
  }
}

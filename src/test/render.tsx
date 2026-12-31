import {
  type RenderOptions,
  screen,
  render as testingLibraryRender,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, ZenProvider } from '@umami/react-zen';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement, ReactNode } from 'react';
import { FlagsContext } from '@/components/hooks/useFlag';
import { type FlagValues, getDefaultFlagValues } from '@/lib/flags';
import enUS from '../../public/intl/messages/en-US.json';
import { setTestUrl } from './navigation';

type TestRenderOptions = Omit<RenderOptions, 'wrapper'> & {
  /** Feature flag values, merged over the declared defaults. */
  flags?: Partial<FlagValues>;
  locale?: string;
  messages?: Record<string, unknown>;
  route?: string;
};

function TestProviders({
  children,
  flags,
  locale = 'en-US',
  messages = enUS,
}: {
  children: ReactNode;
  flags?: Partial<FlagValues>;
  locale?: string;
  messages?: Record<string, unknown>;
}) {
  return (
    <FlagsContext.Provider value={{ ...getDefaultFlagValues(), ...flags }}>
      <ZenProvider>
        <RouterProvider>
          <NextIntlClientProvider locale={locale} messages={messages} onError={() => null}>
            {children}
          </NextIntlClientProvider>
        </RouterProvider>
      </ZenProvider>
    </FlagsContext.Provider>
  );
}

export function render(
  ui: ReactElement,
  { flags, locale = 'en-US', messages = enUS, route = '/', ...options }: TestRenderOptions = {},
) {
  setTestUrl(route);

  return {
    user: userEvent.setup(),
    ...testingLibraryRender(ui, {
      wrapper: ({ children }) => (
        <TestProviders flags={flags} locale={locale} messages={messages}>
          {children}
        </TestProviders>
      ),
      ...options,
    }),
  };
}

export { screen, userEvent, waitFor, within };

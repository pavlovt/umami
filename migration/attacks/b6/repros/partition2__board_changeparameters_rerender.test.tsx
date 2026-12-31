import { fireEvent, render, screen } from '@testing-library/react';
import { $state } from '@re-runes/react';
import { createContext, useCallback, useContext } from 'react';
import { describe, expect, it } from 'vitest';

// Mirrors BoardProvider (src/app/(main)/boards/BoardProvider.tsx) and BoardEditBody's row add:
// the provider owns $state, changeParameters mutates state.board.parameters in place,
// and a consumer reads board.parameters.rows during render.
const Ctx = createContext<any>(null);

function Provider({ children }: { children: React.ReactNode }) {
  'use no memo';
  const state = $state<{ board: any }>({
    board: { parameters: { rows: [{ id: 'r1', columns: [] }] } },
  });
  const changeParameters = useCallback((change: (p: any) => void) => {
    change(state.board.parameters);
  }, []);
  return (
    <Ctx.Provider value={{ board: state.board, changeParameters }}>{children}</Ctx.Provider>
  );
}

function Consumer() {
  const { board, changeParameters } = useContext(Ctx);
  const rows = board?.parameters?.rows ?? [];
  return (
    <div>
      <span data-test="count">{rows.length}</span>
      <button
        onClick={() =>
          changeParameters((draft: any) => {
            draft.rows.push({ id: `r${draft.rows.length + 1}`, columns: [] });
          })
        }
      >
        add row
      </button>
    </div>
  );
}

describe('partition2 repro: in-place changeParameters re-renders consumers', () => {
  it('shows two rows after a row is pushed through changeParameters', () => {
    render(
      <Provider>
        <Consumer />
      </Provider>,
    );
    expect(screen.getByTestId("count").textContent).toBe('1');
    fireEvent.click(screen.getByText('add row'));
    expect(screen.getByTestId("count").textContent).toBe('2');
  });
});

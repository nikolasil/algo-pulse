import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import LinkedListPage from '@/app/structures/linked-list/page';

const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));

const setSpeed = (ms: number) =>
  fireEvent.change(screen.getByRole('slider', { name: /delay|speed/i }), {
    target: { value: String(ms) },
  });

const open = (section: RegExp) => {
  const button = screen.getByRole('button', { name: section });
  if (button.getAttribute('aria-expanded') !== 'true') fireEvent.click(button);
};

const setList = (values: string) => {
  open(/advanced/i);
  const input = screen.getByLabelText('Manual Input');
  fireEvent.change(input, { target: { value: values } });
  fireEvent.submit(input.closest('form')!);
};

const setTarget = (value: number) =>
  fireEvent.change(screen.getByLabelText('Target:'), {
    target: { value: String(value) },
  });

const choose = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const list = () => screen.getByRole('img', { name: /linked list/i });
const flush = () => act(() => new Promise((r) => setTimeout(r, 0)));

const stepToEnd = async () => {
  for (let i = 0; i < 80; i++) {
    await flush();
    const next = screen.getByRole('button', { name: 'Next step' });
    if (!next.hasAttribute('disabled')) fireEvent.click(next);
  }
};

const LONG = { timeout: 10000 };

describe('Linked list page', () => {
  it('starts with 7 random nodes', () => {
    render(<LinkedListPage />);
    expect(screen.getAllByTestId('list-node')).toHaveLength(7);
  });

  it('caps manual input at 12 nodes', () => {
    render(<LinkedListPage />);
    setList(JSON.stringify(Array.from({ length: 15 }, (_, i) => i)));
    expect(screen.getAllByTestId('list-node')).toHaveLength(12);
    expect(screen.getByText(/first 12 values/)).toBeInTheDocument();

    click('Insert');
    click('Start');
    expect(screen.getByText(/list is full/)).toBeInTheDocument();
  });

  it('reverses the list, logs it and keeps the result', async () => {
    render(<LinkedListPage />);
    setList('[1, 2, 3]');
    setSpeed(1);
    click('Start');
    expect(await screen.findByText('REVERSED', {}, LONG)).toBeInTheDocument();
    expect(list()).toHaveAccessibleName(/From head: 3, 2, 1, then null/);
    open(/advanced/i);
    expect(screen.getByLabelText('Manual Input')).toHaveValue('[3,2,1]');
  }, 20000);

  it('shows the full result under the list', async () => {
    render(<LinkedListPage />);
    setList('[1, 2, 3]');
    setSpeed(1);
    click('Find Cycle');
    choose('Cycle back to', '1');
    click('Start');
    expect(
      await screen.findByText(/^Result: cycle starts at 2/, {}, LONG),
    ).toBeInTheDocument();
  }, 20000);

  it('restores the list on Stop', async () => {
    render(<LinkedListPage />);
    setList('[1, 2, 3]');
    click('Step');
    for (let i = 0; i < 6; i++) {
      await flush();
      click('Next step');
    }
    await flush();
    expect(list()).toHaveAccessibleName(/Not reached from head/);
    click('Stop');
    expect(list()).toHaveAccessibleName(/From head: 1, 2, 3, then null\.$/);
    expect(screen.getByText('Run stopped.')).toHaveAttribute('role', 'status');
    expect(screen.queryByText('REVERSED')).not.toBeInTheDocument();
  });

  it('inserts at the chosen position by stepping', async () => {
    render(<LinkedListPage />);
    setList('[1, 2, 3]');
    click('Insert');
    setTarget(9);
    choose('Insert at position', '3');
    click('Step');
    await stepToEnd();
    expect(list()).toHaveAccessibleName(/From head: 1, 2, 3, 9, then null/);
    expect(screen.getByText(/Run complete. inserted 9/)).toBeInTheDocument();
    expect(screen.getByLabelText('Manual Input')).toHaveValue('[1,2,3,9]');
    // The size changed, so the position is back at its default
    expect(screen.getByLabelText('Insert at position')).toHaveValue('2');
  });

  it('shows the run options by the list and locks them in a run', async () => {
    render(<LinkedListPage />);
    click('Insert');
    expect(screen.getByLabelText('Insert at position')).toBeEnabled();
    click('Step');
    await flush();
    expect(screen.getByLabelText('Insert at position')).toBeDisabled();
  });

  it('deletes down to an empty list', async () => {
    render(<LinkedListPage />);
    setList('[5]');
    setSpeed(1);
    click('Delete');
    setTarget(5);
    click('Start');
    expect(await screen.findByText('DELETED', {}, LONG)).toBeInTheDocument();
    expect(list()).toHaveAccessibleName(/0 nodes\. Head is null/);

    setTarget(5);
    click('Start');
    expect(await screen.findByText('MISSING', {}, LONG)).toBeInTheDocument();
  }, 20000);

  it('lets the cycle be moved or removed', async () => {
    render(<LinkedListPage />);
    setList('[1, 2, 3, 4, 5]');
    setSpeed(1);
    click('Find Cycle');
    expect(list()).toHaveAccessibleName(/back to 3 \(node 3\)/);
    choose('Cycle back to', '0');
    click('Start');
    expect(await screen.findByText('CYCLE', {}, LONG)).toBeInTheDocument();
    expect(screen.getByText(/Run complete. cycle starts at 1/)).toBeTruthy();

    choose('Cycle back to', 'none');
    expect(list()).toHaveAccessibleName(/then null/);
    click('Start');
    expect(await screen.findByText('NO CYCLE', {}, LONG)).toBeInTheDocument();

    setList('[1, 2]');
    expect(screen.getByLabelText('Cycle back to')).toHaveValue('0');
  }, 30000);
});

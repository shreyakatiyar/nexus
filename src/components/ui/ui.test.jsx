import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Meter } from './Meter';
import { Modal } from './Modal';
import { ErrorState } from './ErrorState';
import { Checkbox } from './Checkbox';

describe('Meter', () => {
  it('exposes value and a status word, not just colour', () => {
    render(<Meter label="Seats" used={90} limit={100} />);
    const meter = screen.getByRole('meter', { name: 'Seats' });
    expect(meter).toHaveAttribute('aria-valuenow', '90');
    expect(meter).toHaveAttribute('aria-valuetext', '90 of 100');
    expect(screen.getByText('Near limit')).toBeInTheDocument();
  });
  it('shows unlimited plans plainly', () => {
    render(<Meter label="API calls" used={5000} limit={0} />);
    expect(screen.getByText('Unlimited')).toBeInTheDocument();
    expect(screen.getByText(/of unlimited/)).toBeInTheDocument();
  });
  it('flags overage', () => {
    render(<Meter label="Storage" used={120} limit={100} unit=" GB" />);
    expect(screen.getByText('Over limit')).toBeInTheDocument();
    expect(screen.getByText(/120 GB of 100 GB/)).toBeInTheDocument();
  });
});

describe('ErrorState', () => {
  it('shows the message and retries on demand', async () => {
    const onRetry = vi.fn();
    render(<ErrorState error={new Error('Server on fire')} onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Server on fire');
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe('Checkbox', () => {
  it('reflects the indeterminate state on the DOM node', () => {
    render(<Checkbox aria-label="all" indeterminate checked={false} onChange={() => {}} />);
    expect(screen.getByLabelText('all').indeterminate).toBe(true);
  });
});

function Harness({ initiallyOpen = true }) {
  const [open, setOpen] = useState(initiallyOpen);
  const [n, setN] = useState(0);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <button onClick={() => setN((x) => x + 1)}>Rerender</button>
      {/* inline onClose on purpose: a new function every render */}
      <Modal open={open} onClose={() => setOpen(false)} title={`Dialog ${n}`} footer={<button>Save</button>}>
        <input aria-label="Name" />
      </Modal>
    </>
  );
}

describe('Modal', () => {
  it('moves focus in, closes on Escape and gives focus back', async () => {
    const user = userEvent.setup();
    render(<Harness initiallyOpen={false} />);
    const opener = screen.getByText('Open');
    await user.click(opener);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toContainElement(document.activeElement);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('traps Tab inside the dialog', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const dialog = screen.getByRole('dialog');
    for (let i = 0; i < 6; i++) {
      await user.tab();
      expect(dialog).toContainElement(document.activeElement);
    }
  });

  it('does not steal focus when the parent re-renders while the user is typing', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = within(screen.getByRole('dialog')).getByLabelText('Name');
    await user.click(input);
    await user.type(input, 'abc');
    expect(input).toHaveFocus();
    // Re-render the parent (new inline onClose): focus must stay where the user put it.
    screen.getByText('Rerender').click();
    expect(await screen.findByRole('dialog', { name: 'Dialog 1' })).toBeInTheDocument();
    expect(input).toHaveFocus();
    expect(input).toHaveValue('abc');
  });
});

describe('Checkbox click target', () => {
  it('toggles once when the padding around the box is clicked, even inside a label', async () => {
    const onChange = vi.fn();
    const { container } = render(<label><Checkbox aria-label="x" checked={false} onChange={onChange} /> Option</label>);
    await userEvent.click(container.querySelector('span'));
    expect(onChange).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByLabelText('x'));
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});

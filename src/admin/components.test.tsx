import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/i18n';
import { Markdown } from '@/components/ui/Markdown';
import { TagsInput } from './Fields';

function Tags() {
  const [tags, setTags] = useState<string[]>(['PyTorch']);
  return <TagsInput id="t" value={tags} onChange={setTags} />;
}

describe('admin components', () => {
  it('TagsInput adds tags with Enter/comma and removes them', async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider initialLocale="en">
        <Tags />
      </I18nProvider>,
    );
    const input = screen.getByRole('textbox');
    await user.type(input, 'ONNX{Enter}');
    await user.type(input, 'TensorFlow,');
    expect(screen.getByText('ONNX')).toBeInTheDocument();
    expect(screen.getByText('TensorFlow')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove PyTorch' }));
    expect(screen.queryByText('PyTorch')).not.toBeInTheDocument();
  });

  it('Markdown never renders injected script or event handlers', () => {
    const { container } = render(<Markdown source={'Hello <img src=x onerror="alert(1)"> [x](javascript:alert(1))'} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull(); // raw HTML is shown as text, not parsed
    expect(container.querySelector('[onerror]')).toBeNull();
    expect(container.querySelector('a')?.getAttribute('href') ?? '').not.toMatch(/javascript:/i);
  });
});

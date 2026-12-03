import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { SketchAnswer } from './sketch-answer';

afterEach(cleanup);

function draw(canvas: HTMLElement) {
  fireEvent.click(canvas, { detail: 0 });
  fireEvent.keyDown(canvas, { key: 'ArrowRight' });
  fireEvent.click(canvas, { detail: 0 });
}

const segment = {
  from: { column: 0, row: 0 },
  to: { column: 1, row: 0 },
  line: 'visible',
};

test('draws from the keyboard in the selected projection without discarding other views', () => {
  const onChange = vi.fn();
  render(
    <SketchAnswer
      component="OrthoSketch"
      props={{ width: 3, depth: 2, height: 2, showHidden: true }}
      raw={{ front: [], top: [segment], right: [] }}
      theme="light"
      onChange={onChange}
    />,
  );
  draw(screen.getByRole('button', { name: 'Draw on front view grid' }));
  expect(onChange).toHaveBeenCalledWith({
    front: [segment],
    top: [segment],
    right: [],
  });
  fireEvent.click(screen.getByRole('radio', { name: /^Right/u }));
  expect(
    screen.getByRole('button', { name: 'Draw on right view grid' }),
  ).toBeTruthy();
});

test('offers isometric alternatives with selection feedback and handles malformed props', () => {
  const onChange = vi.fn();
  const options = ['a', 'b', 'c', 'd'].map((id) => ({
    id,
    voxels: [{ x: 0, y: 0, z: 0 }],
    extraDash: false,
  }));
  const view = render(
    <SketchAnswer
      component="IsoOptions"
      props={{ options }}
      raw={{ option: 'b' }}
      theme="light"
      onChange={onChange}
    />,
  );
  const radios = screen.getAllByRole('radio');
  expect(radios[1]).toHaveProperty('checked', true);
  if (radios[0]) fireEvent.click(radios[0]);
  expect(onChange).toHaveBeenCalledWith({ option: 'a' });
  view.rerender(
    <SketchAnswer
      component="IsoOptions"
      props={{ options: [] }}
      raw={null}
      theme="light"
      onChange={onChange}
    />,
  );
  expect(screen.getByText('The drawing choices are unavailable.')).toBeTruthy();
  view.rerender(
    <SketchAnswer
      component="OrthoSketch"
      props={{}}
      raw={null}
      theme="light"
      onChange={onChange}
    />,
  );
  expect(screen.getByText('The drawing grid is unavailable.')).toBeTruthy();
});

test('responds on a stand-alone grid with a segment list', () => {
  const onChange = vi.fn();
  render(
    <SketchAnswer
      component="IsoGrid"
      props={{ columns: 3, rows: 3 }}
      raw={null}
      theme="light"
      onChange={onChange}
    />,
  );
  draw(screen.getByRole('button', { name: /Draw on/u }));
  expect(onChange).toHaveBeenCalledWith({ segments: [segment] });
});

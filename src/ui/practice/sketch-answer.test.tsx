import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { SketchAnswer } from './sketch-answer';
import { SketchGrid } from '../../diagrams/drawing/sketch-grid';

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

test('labels velocity and time and exposes drawn coordinates in engineering units', () => {
  const onChange = vi.fn();
  render(
    <SketchAnswer
      component="VelocitySketch"
      props={{ columns: 9, rows: 8 }}
      raw={{ segments: [segment] }}
      theme="light"
      onChange={onChange}
    />,
  );
  const graph = screen.getByRole('img', { name: 'Velocity–time grid' });
  expect(graph.textContent).toContain('Time (s)');
  expect(graph.textContent).toContain('Velocity (m/s)');
  expect(screen.queryByRole('radio')).toBeNull();
  fireEvent.click(screen.getByText('Drawn segments', { exact: true }));
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Remove visible segment from 0 s, 0 m/s to 1 s, 0 m/s',
    }),
  );
  expect(onChange).toHaveBeenCalledWith({ segments: [] });
});

test('undoes a graph stroke, clears a drawing and skips a zero-length stroke', () => {
  render(
    <SketchGrid
      mode="light"
      isometric={false}
      axes={{ horizontal: 'Time (s)', vertical: 'Velocity (m/s)' }}
    />,
  );
  const canvas = screen.getByRole('button', { name: /Draw on/u });
  const status = screen.getByRole('status');
  const undo = screen.getByRole('button', { name: 'Undo' });
  draw(canvas);
  expect(status.textContent).toContain('1 segment.');
  fireEvent.click(undo);
  expect(status.textContent).toContain('0 segments.');

  fireEvent.click(canvas, { detail: 0 });
  fireEvent.click(canvas, { detail: 0 });
  expect(status.textContent).toContain('0 segments.');

  draw(canvas);
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(status.textContent).toContain('0 segments.');
  fireEvent.keyDown(canvas, { key: 'Backspace' });
  expect(status.textContent).toContain('1 segment.');
});

test('retains line selection and optional reference for drawing grids', () => {
  const onChange = vi.fn();
  render(
    <SketchGrid
      mode="light"
      isometric={false}
      onChange={onChange}
      reference={[{ ...segment, line: 'visible' }]}
    />,
  );
  fireEvent.click(screen.getByRole('checkbox', { name: 'Show reference' }));
  const hidden = screen.getByRole('radio', { name: 'Hidden' });
  fireEvent.click(hidden);
  expect(hidden).toHaveProperty('checked', true);
  draw(screen.getByRole('button', { name: /Draw on/u }));
  expect(onChange).toHaveBeenCalledWith([{ ...segment, line: 'hidden' }]);
});

test('draws directed tension arrows from the central knot by keyboard', () => {
  const onChange = vi.fn();
  const view = render(
    <SketchAnswer
      component="ForceSketch"
      props={{ columns: 6, rows: 6 }}
      raw={null}
      theme="light"
      onChange={onChange}
    />,
  );
  const grid = screen.getByRole('button', {
    name: 'Draw on free-body sketch grid',
  });
  draw(grid);
  const arrow = {
    from: { column: 3, row: 3 },
    to: { column: 4, row: 3 },
    line: 'visible',
  };
  expect(onChange).toHaveBeenCalledWith({ segments: [arrow] });
  view.rerender(
    <SketchAnswer
      component="ForceSketch"
      props={{ columns: 6, rows: 6 }}
      raw={{ segments: [arrow] }}
      theme="light"
      onChange={onChange}
    />,
  );
  expect(screen.queryByRole('radio')).toBeNull();
  fireEvent.click(screen.getByText('Drawn segments'));
  expect(
    screen.getByText('Force arrow from column 3, row 3 to column 4, row 3.'),
  ).toBeTruthy();
  fireEvent.click(grid, { detail: 0 });
  fireEvent.keyDown(grid, { key: 'ArrowLeft' });
  fireEvent.click(grid, { detail: 0 });
  expect(onChange).toHaveBeenLastCalledWith({
    segments: [arrow, { ...arrow, from: arrow.to, to: arrow.from }],
  });
});

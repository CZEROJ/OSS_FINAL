export function arrangeBlocks(blocks) {
  const placed = [];
  let group = [];
  let ends = [];
  let until = 0;
  let minutes = 0;
  function finishGroup() {
    for (const item of group) placed.push({ ...item, columns: ends.length });
    group = [];
    ends = [];
  }
  for (const block of [...blocks].sort((a, b) => a.start - b.start || b.end - a.end)) {
    if (block.start >= until) finishGroup();
    let column = ends.findIndex(end => end <= block.start);
    if (column === -1) column = ends.length;
    ends[column] = block.end;
    group.push({ block, column });
    minutes += Math.max(0, block.end - Math.max(until, block.start));
    until = Math.max(until, block.end);
  }
  finishGroup();
  return { placed, minutes };
}

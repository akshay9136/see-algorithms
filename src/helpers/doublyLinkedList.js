import { showError, sleep, sound } from '../common/utils';
import { Colors } from '../common/constants';
import $ from 'jquery';

const STEP_SIZE = 75 + 30;
const NODE_TOP = 80;
const NEXT_EDGE_TOP = 92;
const PREV_EDGE_TOP = 106;
const EDGE_WIDTH = 40;
const TILTED_EDGE_WIDTH = 55;

const delay = 500;
const dur = { duration: 0.5 };

const arrowStyle = {
  borderTopColor: 'currentColor',
  transform: 'rotate(-90deg)',
  left: 'unset',
  right: -2,
};

function doublyLinkedList({ tx, txy, bgcolor, animate }) {
  const head = { key: 0 };
  const arr = [head];

  const length = (node) => (node ? 1 + length(node.next) : -1);

  const settleEdge = (eid, x, y, rotate, width = EDGE_WIDTH) => {
    txy(eid, x, y);
    animate(eid, { rotate, width }, dur);
  };

  const revealEdge = async (eid, arrowId, x, y, rotate) => {
    await txy(eid, x, y, 0);
    $(arrowId).css(arrowStyle);
    animate(eid, { rotate, width: TILTED_EDGE_WIDTH, opacity: 1 }, dur);
  };

  const insertAtHead = (value) => {
    if (!head.next) return insertAtTail(value);
    return insertAt(value, 0);
  };

  const insertAtTail = async (value) => {
    const node = await findNode((a) => !a.next);
    const key = arr.length;
    const nextEid = `.edge${key - 1}Next`;
    const prevEid = `.edge${key - 1}Prev`;
    node.next = { value, key, nextEid, prevEid, prev: node };
    arr.push(node.next);
    sound('pop');
    const nodeX = length(head) * STEP_SIZE;
    txy(`#box${key}`, nodeX, NODE_TOP);
    // arrow points right
    await txy(nextEid, nodeX - EDGE_WIDTH, NEXT_EDGE_TOP);
    $(`.arrow${key - 1}Next`).css(arrowStyle);
    animate(nextEid, { opacity: 1, width: EDGE_WIDTH });
    // arrow points left
    await txy(prevEid, nodeX + 10, PREV_EDGE_TOP);
    $(`.arrow${key - 1}Prev`).css(arrowStyle);
    animate(prevEid, { opacity: 1, width: EDGE_WIDTH, rotate: 180 });
    return true;
  };

  const findNode = async (predicate) => {
    let node = head, vi = 0;
    while (node) {
      await bgcolor(`#next${node.key}`, Colors.visited);
      await sleep(delay);
      await bgcolor(`#next${node.key}`, Colors.white);
      if (predicate(node, vi)) break;
      node = node.next;
      vi++;
    }
    return node;
  };

  const insertAt = async (value, k) => {
    if (k === length(head)) return insertAtTail(value);
    if (k > length(head) || k < 0) {
      showError('Index is out of bounds.');
      return false;
    }
    const prev = await findNode((_, i) => i === k);
    const key = arr.length;
    const nextEid = `.edge${key - 1}Next`;
    const prevEid = `.edge${key - 1}Prev`;
    const baseX = k * STEP_SIZE;
    const nodeX = (k + 1) * STEP_SIZE;
    const nextX = (k + 2) * STEP_SIZE;
    const centerX = baseX + STEP_SIZE / 2;
    const next = prev.next;
    await tx(`#box${key}`, centerX);
    await sleep(delay);
    // Existing prev/next arrows rotate upwards to new node above
    // new arrows point down from new node
    sound('pop');
    const prevToNextEid = next.nextEid;
    settleEdge(prevToNextEid, baseX + 30, 80, -50, TILTED_EDGE_WIDTH);
    settleEdge(next.prevEid, baseX + 130, 81, 230, TILTED_EDGE_WIDTH);
    await Promise.all([
      revealEdge(prevEid, `.arrow${key - 1}Prev`, baseX + 84, 38, 130),
      revealEdge(nextEid, `.arrow${key - 1}Next`, baseX + 112, 37, 50),
    ]);
    await sleep(delay * 2);
    // Shift trailing nodes right, settle new node, and flatten all four edges
    sound('swap');
    shiftNodes(next, k + 3);
    tx(`#box${next.key}`, nextX);
    txy(`#box${key}`, nodeX, NODE_TOP);
    settleEdge(prevToNextEid, nodeX - EDGE_WIDTH, NEXT_EDGE_TOP, 0);
    settleEdge(prevEid, nodeX + 10, PREV_EDGE_TOP, 180);
    settleEdge(nextEid, nextX - EDGE_WIDTH, NEXT_EDGE_TOP, 0);
    settleEdge(next.prevEid, nextX + 10, PREV_EDGE_TOP, 180);
    await sleep(delay);
    next.nextEid = nextEid;
    const newNode = { value, key, nextEid: prevToNextEid, prevEid, prev };
    newNode.next = prev.next;
    prev.next = newNode;
    if (newNode.next) newNode.next.prev = newNode;
    arr.push(newNode);
    return true;
  };

  const shiftNodes = (node, vi) => {
    let cur = node.next;
    while (cur) {
      const shiftX = vi * STEP_SIZE;
      tx(`#box${cur.key}`, shiftX);
      tx(cur.nextEid, shiftX - EDGE_WIDTH);
      tx(cur.prevEid, shiftX + 10);
      cur = cur.next;
      vi++;
    }
  };

  const deleteAt = async (k) => {
    if (k >= length(head) || k < 0) {
      showError('Index is out of bounds.');
      return false;
    }
    const node = await findNode((_, i) => i - 1 === k);
    animate(`#box${node.key}`, { opacity: 0 });
    animate(node.nextEid, { opacity: 0 });
    animate(node.prevEid, { opacity: 0 });
    await sleep(delay);
    if (node.next) sound('swap');
    shiftNodes(node, k + 1);
    node.prev.next = node.next;
    if (node.next) node.next.prev = node.prev;
    return true;
  };

  return { insertAtHead, insertAtTail, insertAt, deleteAt };
}

export default doublyLinkedList;

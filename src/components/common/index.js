import styles from '@/styles/numbers.module.css';
import { motion } from 'motion/react';
import { memo } from 'react';
import AdUnit from './ad-unit';
import AlgoSteps from './algorithm-steps';
import Article, { Section, ListItems } from './article';
import Canvas from './canvas';
import CodeSnippet from './code-snippet';
import ColorLegend from './color-legend';
import ComplexityTable from './complexity-table';
import CustomSeo from './custom-seo';
import DrawGraph, { Plane } from './draw-graph';
import InputNumbers from './input-numbers';
import DSInput from './ds-input';
import TreeInput from './tree-input';
import Numbers, { Numbox } from './numbers';
import SavedDataList from './saved-data';
import ExamplePicker from './example-picker';
import SearchInput from './search-input';
import SearchingVisualizer from './searching-visualizer';
import SortingVisualizer from './sorting-visualizer';
import SpeedControl from './speed-control';
import Spinner from './spinner';

export {
  AdUnit,
  AlgoSteps,
  Article,
  Section,
  ListItems,
  Canvas,
  CodeSnippet,
  ColorLegend,
  ComplexityTable,
  CustomSeo,
  DrawGraph,
  Plane,
  DSInput,
  TreeInput,
  InputNumbers,
  Numbers,
  Numbox,
  SavedDataList,
  ExamplePicker,
  SearchInput,
  SearchingVisualizer,
  SortingVisualizer,
  SpeedControl,
  Spinner,
};

export const Numkey = memo(function Numkey(props) {
  const { index, value, ...rest } = props;
  return (
    <motion.span
      className={`numkey${index}`}
      style={{
        color: 'var(--color-label)',
        position: 'absolute',
        fontWeight: 'bold',
        fontSize: 14,
      }}
      {...rest}
    >
      {value}
    </motion.span>
  );
});

export const Node = memo(function Node(props) {
  const { index, value, showBf, ...rest } = props;
  return (
    <motion.div
      className={`${styles.numbox} ${styles.node} node${index}`}
      {...rest}
    >
      {value}
      {showBf && <span className={`tag${index}`} />}
    </motion.div>
  );
});

export const Edge = memo(function Edge(props) {
  const { index, value, ...rest } = props;
  return (
    <motion.div
      className={`${styles.edge} edge${index}`}
      initial={{ opacity: 0 }}
      {...rest}
    >
      {value}
      <div className={`${styles.arrow} arrow${index}`} />
    </motion.div>
  );
});

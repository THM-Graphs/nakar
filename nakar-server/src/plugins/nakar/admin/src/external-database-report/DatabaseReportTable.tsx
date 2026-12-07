import {
  Flex,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
  Typography,
  VisuallyHidden,
} from '@strapi/design-system';
import type { CSSProperties, JSX, ReactNode } from 'react';

const singleLineCellStyle: CSSProperties = {
  whiteSpace: 'nowrap',
  overflowWrap: 'normal',
};

function getColumnStyle(column: string): CSSProperties | undefined {
  return column === 'Type' || column === 'Status'
    ? singleLineCellStyle
    : undefined;
}

export function DatabaseReportTable(props: {
  title: string;
  statusIcon: string;
  columns: string[];
  rows: ReactNode[][];
}): JSX.Element | null {
  if (props.rows.length === 0) {
    return null;
  }
  const heading: string = `${props.title} (${props.rows.length.toString()})`;
  return (
    <Flex direction="column" alignItems="stretch" gap={3}>
      <Typography variant="delta" tag="h2">
        {heading}
      </Typography>
      <Table
        aria-label={heading}
        colCount={props.columns.length + 1}
        rowCount={props.rows.length + 1}
        style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
      >
        <Thead style={singleLineCellStyle}>
          <Tr>
            <Th scope="col">
              <VisuallyHidden>Status icon</VisuallyHidden>
            </Th>
            {props.columns.map((column: string): JSX.Element => (
              <Th key={column} scope="col">
                <Typography variant="sigma">{column}</Typography>
              </Th>
            ))}
          </Tr>
        </Thead>
        <Tbody>
          {props.rows.map((row: ReactNode[], index: number): JSX.Element => (
            <Tr key={index}>
              <Td>
                <span aria-hidden="true">{props.statusIcon}</span>
              </Td>
              {row.map((cell: ReactNode, columnIndex: number): JSX.Element => (
                <Td
                  key={props.columns[columnIndex]}
                  style={getColumnStyle(props.columns[columnIndex])}
                >
                  <Typography>{cell ?? '–'}</Typography>
                </Td>
              ))}
            </Tr>
          ))}
        </Tbody>
      </Table>
    </Flex>
  );
}

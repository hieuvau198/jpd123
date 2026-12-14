import React, { useMemo } from 'react';
import { Table } from 'antd';
import { useIsMobile } from '@/shared/hooks/useIsMobile';

const ACTION_COL_PATTERN = /^(action|actions|remove|delete|ops|thao tác|xóa|tác vụ|hành động)$/i;

const getCellValue = (record, dataIndex) => {
  if (dataIndex === undefined || dataIndex === null) return record;
  if (Array.isArray(dataIndex)) {
    return dataIndex.reduce((acc, key) => (acc != null ? acc[key] : undefined), record);
  }
  return record?.[dataIndex];
};

const isActionColumn = (col, index, total) => {
  if (col.mobileKeep === true) return true;
  if (col.mobileKeep === false) return false;
  if (index !== total - 1) return false;
  const keyStr = String(col.key ?? '').trim();
  const titleStr = typeof col.title === 'string' ? col.title.trim() : '';
  return ACTION_COL_PATTERN.test(keyStr) || ACTION_COL_PATTERN.test(titleStr);
};

const getColumnLabel = (col) => {
  if (col.mobileLabel === false || col.mobileLabel === '') return '';
  if (typeof col.mobileLabel === 'string') return col.mobileLabel;
  if (typeof col.title === 'string') return col.title;
  return '';
};

const isPlaceholderDash = (node) => {
  if (node === null || node === undefined || node === '' || node === false) return true;
  if (typeof node === 'string' && node.trim() === '-') return true;
  if (
    React.isValidElement(node) &&
    typeof node.props?.children === 'string' &&
    node.props.children.trim() === '-'
  ) {
    return true;
  }
  return false;
};

const stripCustomColumnProps = (col) => {
  const {
    mobileKeep: _mobileKeep,
    mobileOmit: _mobileOmit,
    mobileLabel: _mobileLabel,
    mobileWidth: _mobileWidth,
    mobileTitle: _mobileTitle,
    mobileRender: _mobileRender,
    ...rest
  } = col;
  return rest;
};

/**
 * Drop-in replacement for Ant Design <Table> in Admin pages.
 * On desktop (>= 768px): renders all columns with normal scrolling.
 * On mobile (< 768px): collapses extra columns into the first column and disables
 * `scroll={{ x: 'max-content' }}` with `tableLayout="fixed"` so tables never overflow horizontally.
 */
const AdminResponsiveTable = ({
  columns = [],
  mobileColumns,
  mobileBreakpoint = 768,
  scroll,
  size,
  className = '',
  rowSelection,
  tableLayout,
  ...restProps
}) => {
  const isMobile = useIsMobile(mobileBreakpoint);

  const resolvedColumns = useMemo(() => {
    if (!isMobile) {
      return columns.map(stripCustomColumnProps);
    }

    if (Array.isArray(mobileColumns)) {
      return mobileColumns.map(stripCustomColumnProps);
    }

    const visibleCols = columns.filter((col) => col && !col.hidden);
    if (visibleCols.length === 0) return [];

    // If there are only 1-2 columns, just let column 1 flex and cap any fixed action column width
    if (visibleCols.length <= 2) {
      return visibleCols.map((col, idx) => {
        const clean = stripCustomColumnProps(col);
        if (idx === 0) {
          return {
            ...clean,
            width: undefined,
            fixed: undefined,
            title: col.mobileTitle ?? clean.title,
            render: col.mobileRender || clean.render,
          };
        }
        return {
          ...clean,
          fixed: undefined,
          width:
            col.mobileWidth ??
            (typeof clean.width === 'number' ? Math.min(clean.width, 112) : undefined),
        };
      });
    }

    const primaryCol = visibleCols[0];
    const keptCols = [];
    const mergedCols = [];

    visibleCols.slice(1).forEach((col, offset) => {
      const idx = offset + 1;
      if (isActionColumn(col, idx, visibleCols.length)) {
        keptCols.push(col);
      } else if (!col.mobileOmit) {
        mergedCols.push(col);
      }
    });

    const cleanPrimary = stripCustomColumnProps(primaryCol);
    const mobilePrimaryCol = {
      ...cleanPrimary,
      width: undefined,
      fixed: undefined,
      title: primaryCol.mobileTitle ?? cleanPrimary.title,
      render: (value, record, index) => {
        if (typeof primaryCol.mobileRender === 'function') {
          return primaryCol.mobileRender(value, record, index);
        }

        const primaryVal = getCellValue(record, primaryCol.dataIndex);
        const primaryContent = primaryCol.render
          ? primaryCol.render(primaryVal, record, index)
          : primaryVal;

        const metaItems = mergedCols
          .map((mc, mIdx) => {
            const cellVal = getCellValue(record, mc.dataIndex);
            const rendered = mc.render ? mc.render(cellVal, record, index) : cellVal;
            if (isPlaceholderDash(rendered)) return null;
            const label = getColumnLabel(mc);
            return (
              <div
                key={mc.key || mc.dataIndex || mIdx}
                className="admin-mobile-meta-item"
              >
                {label ? <span className="admin-mobile-meta-label">{label}:</span> : null}
                <span className="admin-mobile-meta-value">{rendered}</span>
              </div>
            );
          })
          .filter(Boolean);

        return (
          <div className="admin-mobile-primary-cell">
            <div className="admin-mobile-primary-main">{primaryContent}</div>
            {metaItems.length > 0 && (
              <div className="admin-mobile-meta-list">{metaItems}</div>
            )}
          </div>
        );
      },
    };

    const mobileKeptCols = keptCols.map((col) => {
      const clean = stripCustomColumnProps(col);
      return {
        ...clean,
        fixed: undefined,
        title: col.mobileTitle ?? clean.title,
        width:
          col.mobileWidth ??
          (typeof clean.width === 'number' ? Math.min(clean.width, 104) : 92),
        render: col.mobileRender || clean.render,
      };
    });

    return [mobilePrimaryCol, ...mobileKeptCols];
  }, [columns, mobileColumns, isMobile]);

  const resolvedRowSelection = useMemo(() => {
    if (!rowSelection) return undefined;
    if (!isMobile) return rowSelection;
    return {
      ...rowSelection,
      columnWidth: rowSelection.columnWidth || 34,
    };
  }, [rowSelection, isMobile]);

  const combinedClassName = isMobile
    ? `${className} admin-responsive-table admin-responsive-table-mobile`.trim()
    : `${className} admin-responsive-table`.trim();

  return (
    <Table
      {...restProps}
      columns={resolvedColumns}
      rowSelection={resolvedRowSelection}
      size={isMobile ? 'small' : size}
      tableLayout={isMobile ? 'fixed' : tableLayout}
      scroll={isMobile ? undefined : scroll}
      className={combinedClassName}
    />
  );
};

export default AdminResponsiveTable;

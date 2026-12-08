import styled from 'styled-components';
import { theme } from '../../styles/theme';

export const Card = styled.article`
  background: ${theme.colors.surface};
  border: 1px solid ${theme.colors.border};
  border-radius: 12px;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
`;

export const Header = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
`;

export const Title = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

export const Name = styled.span`
  font-size: 14px;
  font-weight: 600;
  color: ${theme.colors.text};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

export const SymbolLine = styled.span`
  font-size: 12px;
  color: ${theme.colors.textSecondary};
`;

export const Flags = styled.span`
  font-size: 18px;
  letter-spacing: 1px;
  flex-shrink: 0;
`;

export const PriceRow = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
`;

export const Price = styled.span`
  font-family: ${theme.font.mono};
  font-variant-numeric: tabular-nums;
  font-size: 24px;
  font-weight: 700;
  color: ${theme.colors.text};
`;

export const ChangeBadge = styled.span<{ $positive: boolean | null }>`
  font-family: ${theme.font.mono};
  font-variant-numeric: tabular-nums;
  font-size: 13px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 6px;
  background: ${({ $positive }) =>
    $positive === null
      ? 'transparent'
      : $positive
        ? 'rgba(0, 201, 133, 0.12)'
        : 'rgba(240, 100, 114, 0.12)'};
  color: ${({ $positive }) =>
    $positive === null
      ? theme.colors.textSecondary
      : $positive
        ? theme.colors.up
        : theme.colors.down};
`;

export const Rows = styled.dl`
  margin: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 16px;
`;

export const Row = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
`;

export const Label = styled.dt`
  font-size: 11px;
  color: ${theme.colors.textSecondary};
  text-transform: uppercase;
  letter-spacing: 0.04em;
`;

export const Value = styled.dd`
  margin: 0;
  font-family: ${theme.font.mono};
  font-variant-numeric: tabular-nums;
  font-size: 14px;
  color: ${theme.colors.text};
`;

export const Footer = styled.div`
  border-top: 1px solid ${theme.colors.border};
  padding-top: 8px;
  font-size: 11px;
  color: ${theme.colors.textSecondary};
`;

export const StaleNote = styled.span`
  color: ${theme.colors.down};
`;

export const UnavailableNote = styled.div`
  font-size: 13px;
  color: ${theme.colors.textSecondary};
  padding: 8px 0;
`;

import styled, { keyframes } from 'styled-components';
import { theme } from '../../styles/theme';

const scroll = keyframes`
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
`;

export const TickerBar = styled.div`
  width: 100%;
  height: ${theme.ticker.height};
  background: #0a0d13;
  border-bottom: 1px solid ${theme.colors.border};
  overflow: hidden;
  display: flex;
  align-items: center;
  flex-shrink: 0;
`;

export const Track = styled.div`
  display: flex;
  width: max-content;
  animation: ${scroll} 60s linear infinite;

  ${TickerBar}:hover & {
    animation-play-state: paused;
  }
`;

export const Group = styled.div`
  display: flex;
  align-items: center;
  flex-shrink: 0;
`;

export const Item = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 20px;
  white-space: nowrap;
  font-size: 13px;
  border-right: 1px solid ${theme.colors.border};
`;

export const Flags = styled.span`
  font-size: 14px;
  letter-spacing: 1px;
`;

export const Symbol = styled.span`
  color: ${theme.colors.textSecondary};
  font-weight: 600;
`;

export const Price = styled.span`
  color: ${theme.colors.text};
  font-family: ${theme.font.mono};
  font-variant-numeric: tabular-nums;
  font-weight: 600;
`;

export const Change = styled.span<{ $positive: boolean | null }>`
  font-family: ${theme.font.mono};
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: ${({ $positive }) =>
    $positive === null
      ? theme.colors.textSecondary
      : $positive
        ? theme.colors.up
        : theme.colors.down};
`;

export const ClosedTag = styled.span`
  color: ${theme.colors.textSecondary};
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  border: 1px solid ${theme.colors.border};
  border-radius: 4px;
  padding: 2px 6px;
`;

export const Unavailable = styled.span`
  color: ${theme.colors.textSecondary};
  font-size: 12px;
`;

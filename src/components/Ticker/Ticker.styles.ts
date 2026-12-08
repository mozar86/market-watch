import styled, { keyframes } from 'styled-components';
import { theme } from '../../styles/theme';

const scroll = keyframes`
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
`;

export const TickerWrap = styled.div`
  position: relative;
  width: 100%;
  flex-shrink: 0;
`;

export const TickerBar = styled.div`
  position: relative;
  width: 100%;
  height: ${theme.ticker.height};
  background: #0a0d13;
  border-bottom: 1px solid ${theme.colors.border};
  overflow: hidden;
  display: flex;
  align-items: center;
  flex-shrink: 0;
`;

export const Track = styled.div<{ $duration: number; $paused: boolean }>`
  display: flex;
  width: max-content;
  animation: ${scroll} ${({ $duration }) => $duration}s linear infinite;
  animation-play-state: ${({ $paused }) => ($paused ? 'paused' : 'running')};

  ${TickerBar}:hover & {
    animation-play-state: paused;
  }
`;

export const Controls = styled.div`
  position: absolute;
  top: 0;
  right: 0;
  height: 100%;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px 0 12px;
  background: #0a0d13;
  border-left: 1px solid ${theme.colors.border};
  z-index: 2;
  flex-shrink: 0;
`;

export const ControlButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 28px;
  padding: 0 6px;
  background: ${theme.colors.surface};
  color: ${theme.colors.text};
  border: 1px solid ${theme.colors.border};
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;

  &:hover {
    border-color: ${theme.colors.textSecondary};
  }

  &:focus-visible {
    outline: 2px solid ${theme.colors.textSecondary};
    outline-offset: 1px;
  }
`;

export const SelectorPanel = styled.div`
  position: absolute;
  top: calc(100% + 8px);
  right: 8px;
  width: min(280px, calc(100vw - 16px));
  max-height: 70vh;
  overflow-y: auto;
  padding: 8px;
  background: ${theme.colors.surface};
  border: 1px solid ${theme.colors.border};
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  z-index: 10;
`;

export const PanelSection = styled.div`
  padding: 4px 0 8px;
  border-bottom: 1px solid ${theme.colors.border};

  &:last-child {
    border-bottom: 0;
    padding-bottom: 4px;
  }
`;

export const SpeedRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
`;

export const SelectorTitle = styled.div`
  padding: 4px 8px 8px;
  color: ${theme.colors.textSecondary};
  font-size: 12px;
  font-weight: 600;
`;

export const SelectorRow = styled.label`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;

  &:hover {
    background: rgba(255, 255, 255, 0.04);
  }

  input {
    accent-color: ${theme.colors.up};
  }
`;

export const SelectorCount = styled.div`
  padding: 8px 8px 4px;
  color: ${theme.colors.textSecondary};
  font-size: 11px;
`;

export const SpeedLabel = styled.span`
  min-width: 38px;
  text-align: center;
  color: ${theme.colors.textSecondary};
  font-family: ${theme.font.mono};
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 600;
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

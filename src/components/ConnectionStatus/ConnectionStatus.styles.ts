import styled from 'styled-components';
import { theme } from '../../styles/theme';

export const StatusPill = styled.div<{ $tone: 'green' | 'amber' | 'red' | 'gray' }>`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 500;
  color: ${theme.colors.text};
  background: ${theme.colors.surface};
  border: 1px solid ${theme.colors.border};
  border-radius: 999px;
  padding: 6px 12px;
  max-width: 100%;
`;

export const Dot = styled.span<{ $tone: 'green' | 'amber' | 'red' | 'gray' }>`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  background: ${({ $tone }) =>
    $tone === 'green'
      ? theme.colors.up
      : $tone === 'amber'
        ? '#F5B544'
        : $tone === 'red'
          ? theme.colors.down
          : theme.colors.textSecondary};
`;

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import StatusData from '../src/components/StatusData';

describe('<StatusData />', () => {
  test('tersembunyi saat Online', async () => {
    await render(<StatusData sumber="Online" />);
    expect(screen.queryByText(/Data terbaru/)).toBeNull();
  });

  test('menampilkan label cache dan tombol coba lagi', async () => {
    const coba = jest.fn();
    await render(<StatusData sumber="Cache" waktu="2026-12-09T10:00:00Z" pesan="Server tidak menjawab" onCobaLagi={coba} />);
    expect(screen.getByText(/menampilkan data tersimpan/)).toBeTruthy();
    expect(screen.getByText('Server tidak menjawab')).toBeTruthy();
    await fireEvent.press(screen.getByText('Coba lagi'));
    expect(coba).toHaveBeenCalled();
  });
});

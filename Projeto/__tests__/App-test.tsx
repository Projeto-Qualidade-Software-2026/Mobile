import { render } from '@testing-library/react-native';

import App from '../App';

test('renders without crashing', async () => {
  const { toJSON } = await render(<App />);
  expect(toJSON()).not.toBeNull();
});

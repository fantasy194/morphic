import { createRoot } from 'react-dom/client';
import { Button, MorphicProvider, Select } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

createRoot(document.getElementById('root')!).render(
  <MorphicProvider palette="shadcn" density="compact" mode="system" id="scope">
    <Button className="wide-control">Host theme</Button>
    <Select
      label="Choose a project"
      defaultValue="first"
      items={[
        { value: 'first', label: 'First' },
        { value: 'second', label: 'Second' },
      ]}
    />
    <MorphicProvider palette="cyan" mode="light" id="inner">
      <Button>Local theme</Button>
    </MorphicProvider>
  </MorphicProvider>,
);

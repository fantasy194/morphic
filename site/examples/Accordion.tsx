import { Accordion } from '@fantasy194/morphic';

export default function Example() {
  return (
    <Accordion
      items={[
        {
          value: 'spring',
          title: 'What is stiffness?',
          content: 'Higher stiffness moves a spring toward its target faster.',
        },
        {
          value: 'damping',
          title: 'What is damping?',
          content: 'Higher damping reduces oscillation after a change.',
        },
      ]}
    />
  );
}

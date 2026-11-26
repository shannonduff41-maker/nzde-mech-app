import type { Expression, Program } from 'estree';

/** Read a JSON-like MDX attribute without running any authored JavaScript. */
export function mdxLiteral(program: Program | null | undefined): unknown {
  const statement = program?.body[0];
  if (statement?.type === 'ExpressionStatement')
    return literal(statement.expression);
}

function literal(node: Expression): unknown {
  switch (node.type) {
    case 'Literal':
      if (
        node.value === null ||
        ['boolean', 'number', 'string'].includes(typeof node.value)
      )
        return node.value;
      break;
    case 'UnaryExpression': {
      const value = literal(node.argument);
      if (node.operator === '-' && typeof value === 'number') return -value;
      break;
    }
    case 'ArrayExpression':
      return node.elements.map((child) => {
        if (!child || child.type === 'SpreadElement')
          throw new Error('Expected literal data.');
        return literal(child);
      });
    case 'ObjectExpression':
      return Object.fromEntries(
        node.properties.map((property) => {
          if (
            property.type !== 'Property' ||
            property.kind !== 'init' ||
            property.computed ||
            property.value.type === 'AssignmentPattern' ||
            property.value.type === 'RestElement' ||
            property.value.type === 'ArrayPattern' ||
            property.value.type === 'ObjectPattern'
          ) {
            throw new Error('Expected a literal property.');
          }
          const key =
            property.key.type === 'Identifier'
              ? property.key.name
              : literal(property.key);
          if (typeof key !== 'string')
            throw new Error('Expected a literal property name.');
          return [key, literal(property.value)];
        }),
      );
  }
  throw new Error('Expected literal data.');
}

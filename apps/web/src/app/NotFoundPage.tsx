import { ButtonLink } from '../shared/ui/Button';

export function NotFoundPage() {
  return (
    <div className="flex max-w-xl flex-col items-start gap-4">
      <h1 className="text-[clamp(1.75rem,1.25rem+1.5vw,2.5rem)]">No encontramos esta página</h1>
      <p className="text-muted">
        Es posible que el enlace esté incompleto o que el producto ya no exista.
      </p>
      <ButtonLink to="/">Volver a la tienda</ButtonLink>
    </div>
  );
}

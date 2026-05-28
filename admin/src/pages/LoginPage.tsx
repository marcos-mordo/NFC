import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const schema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(1, 'Requerido'),
  totp: z.string().regex(/^\d{6}$/).optional().or(z.literal('')),
});
type FormData = z.infer<typeof schema>;

/**
 * Página de login del admin. Maneja errores comunes (401, 423 lockout) con
 * mensajes claros sin filtrar si el email existe o no.
 */
export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    setServerError(null);
    try {
      const res = await api.post('/admin/auth/login', data);
      setSession({
        accessToken: res.data.accessToken,
        refreshToken: res.data.refreshToken,
        admin: res.data.admin,
      });
      navigate({ to: '/' });
    } catch (err: any) {
      setServerError(err?.response?.data?.message ?? 'Error de inicio de sesión');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/40 px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Panel administrativo</CardTitle>
          <CardDescription>NFC Transporte — El Puerto de Santa María</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" {...register('email')} />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="password">Contraseña</Label>
              <Input id="password" type="password" autoComplete="current-password" {...register('password')} />
              {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="totp">Código 2FA <span className="text-muted-foreground">(opcional)</span></Label>
              <Input id="totp" inputMode="numeric" maxLength={6} {...register('totp')} />
            </div>
            {serverError && (
              <div className="text-sm text-destructive bg-destructive/10 border border-destructive/30 rounded p-2">
                {serverError}
              </div>
            )}
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Entrando…' : 'Entrar'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

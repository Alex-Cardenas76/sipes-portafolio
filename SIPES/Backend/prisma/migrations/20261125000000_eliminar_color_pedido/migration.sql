GRANT DELETE ON TABLE public."ColorPedido" TO sipes_app;
CREATE POLICY sipes_app_delete ON public."ColorPedido" FOR DELETE TO sipes_app USING (true);

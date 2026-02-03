import { ReactNode } from "react";


interface AuthLayoutProps {
    children: ReactNode;
    title: string;
    description: string;
    headerAction?: ReactNode;
}

const AuthLayout = ({ children, title, description, headerAction }: AuthLayoutProps) => {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
            <div className="mb-8 flex flex-col items-center">
                <img src={import.meta.env.BASE_URL + "logo-cb.png"} alt="CodeByte" className="h-12 mb-4" />
                <h2 className="text-center text-3xl font-extrabold text-foreground">
                    Health Report Monitor
                </h2>
            </div>
            <div className="w-full max-w-md bg-card rounded-lg shadow-sm border border-border p-8">
                <div className="space-y-1 mb-6">
                    <h1 className="text-2xl font-bold text-center text-foreground">{title}</h1>
                    <p className="text-center text-muted-foreground">{description}</p>
                </div>
                <div>{children}</div>
            </div>

            {/* Render headerAction outside and below the card */}
            {headerAction && (
                <div className="fixed bottom-6 right-6 z-50">
                    {headerAction}
                </div>
            )}
        </div>
    );
};

export default AuthLayout;

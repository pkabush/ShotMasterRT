import ResizableContainer from "./ResizableContainer";
import type { PropsWithChildren } from "react";


export const PreviewStrip = ({ children }: PropsWithChildren) => {
    return (
        <div className="d-flex flex-column gap-3">
            <ResizableContainer initialHeight={200}>
                <div className="d-flex overflow-auto gap-0 h-100">
                    {children}
                </div>
            </ResizableContainer>
        </div>
    );
};



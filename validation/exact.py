# Independent reference: straight wire, exact (surface-to-surface, ring-averaged) thin-wire kernel,
# rooftop currents, MININEC-style line-integral testing. Free space. Different kernel, testing and code from wireZ.
import numpy as np
from scipy.integrate import quad
from scipy.special import ellipk
C0=299792458.0; MU0=4e-7*np.pi; EPS0=1/(MU0*C0*C0)
PG,PW=np.polynomial.legendre.leggauss(24); PHI=(PG+1)*np.pi/2; PWW=PW*np.pi/2  # phi on [0,pi]
def Kstatic(d,a,b):
    s=d*d+(a+b)**2; m=4*a*b/s
    return (1/(4*np.pi))*(2/np.pi)*ellipk(m)/np.sqrt(s)
def Ksmooth(d,a,b,k):
    R=np.sqrt(d[...,None]**2+a*a+b[...,None]**2-2*a*b[...,None]*np.cos(PHI))
    v=(np.exp(-1j*k*R)-1)/R
    return (v*PWW).sum(-1)/np.pi/(4*np.pi)
def solve(f,h,radius,N,feed_z=0.0):
    k=2*np.pi*f/C0; w=2*np.pi*f
    z=np.linspace(-h,h,N+1); D=z[1]-z[0]; zm=(z[:-1]+z[1:])/2
    rseg=np.array([radius(x) for x in zm])
    def rad_at(x):
        j=np.searchsorted(z,x)-1
        if abs(x-z[min(max(j,0),N)])<1e-12 or abs(x-z[min(j+1,N)])<1e-12:
            i=int(round((x+h)/D)); return np.mean([rseg[max(i-1,0)],rseg[min(i,N-1)]])
        return rseg[min(max(j,0),N-1)]
    GX,GWt=np.polynomial.legendre.leggauss(20)
    def segint(zo,ao,j,shape):
        # int over segment j of shape(z')*K(zo,z') dz' ; shape in {'one','up','down'}
        a0,a1=z[j],z[j+1]; b=rseg[j]
        sh={'one':lambda t:1.0,'up':lambda t:(t-a0)/D,'down':lambda t:(a1-t)/D}[shape]
        pts=[zo] if a0<zo<a1 else None
        re=quad(lambda t:sh(t)*Kstatic(zo-t,ao,b),a0,a1,points=pts,limit=200,epsabs=1e-13)[0]
        tt=a0+(GX+1)*D/2; ww=GWt*D/2
        sm=(np.array([sh(t) for t in tt])*Ksmooth(zo-tt,ao,np.full_like(tt,b),k)*ww).sum()
        return re+sm
    nb=N-1; Z=np.zeros((nb,nb),complex)
    S=np.zeros((N,N),complex)  # S[i,j]: obs at midpoint i, segment j
    for i in range(N):
        for j in range(N): S[i,j]=segint(zm[i],rseg[i],j,'one')
    for mi in range(nb):
        m=mi+1; ao=rad_at(z[m])
        for ni in range(nb):
            n=ni+1
            Aint=segint(z[m],ao,n-1,'up')+segint(z[m],ao,n,'down')
            dphi=(S[m,n-1]-S[m,n])-(S[m-1,n-1]-S[m-1,n])
            Z[mi,ni]=1j*w*MU0*D*Aint-dphi/(1j*w*EPS0*D)
    V=np.zeros(nb,complex); fi=int(round((feed_z+h)/D))-1; V[fi]=1
    I=np.linalg.solve(Z,V); return 1/I[fi]
if __name__=='__main__':
    import sys
    f=14.175e6; h=3.6
    for N in (40,80):
        print(N,'uni5',solve(f,h,lambda x:0.005,N),'uni1.85',solve(f,h,lambda x:0.00185,N))
        tap=lambda x,n=5:0.005+(0.00185-0.005)*(min(int(abs(x)/h*n),n-1)+0.5)/n
        print(N,'taper5',solve(f,h,tap,N))
